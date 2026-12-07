"""Small tests for semak.py, skor.py and set_video_url.py:  python3 -m unittest discover -s tools -p 'test_*.py'"""
import io
import json
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import semak  # noqa: E402
import skor  # noqa: E402
import set_video_url  # noqa: E402


class SemakTests(unittest.TestCase):
    def test_video_id_forms(self):
        self.assertEqual(semak.video_id("https://youtu.be/-1vUzG8sn3U"), "-1vUzG8sn3U")
        self.assertEqual(semak.video_id("https://www.youtube.com/watch?v=hxbcWrATMMk"), "hxbcWrATMMk")
        self.assertEqual(semak.video_id("https://www.youtube.com/shorts/hxbcWrATMMk"), "hxbcWrATMMk")
        self.assertEqual(semak.video_id("https://example.com"), "")

    def test_sub_name(self):
        self.assertEqual(semak.sub_name("https://www.reddit.com/r/qubro_haunted_boa_dev/"), "qubro_haunted_boa_dev")
        self.assertEqual(semak.sub_name(""), "")

    def test_old_video_is_a_fail(self):
        o = semak.Out()
        with redirect_stdout(io.StringIO()):
            semak.check_video(o, {"VIDEO_URL": "https://www.youtube.com/watch?v=hxbcWrATMMk"})
        self.assertEqual(o.fail, 1)

    def test_video_public_and_private(self):
        orig = semak.http_get
        try:
            semak.http_get = lambda url, **k: (200, json.dumps({"title": "T", "author_name": "A"}))
            o = semak.Out()
            with redirect_stdout(io.StringIO()):
                semak.check_video(o, {"VIDEO_URL": "https://youtu.be/-1vUzG8sn3U", "VIDEO_SECONDS": "51 s"})
            self.assertEqual(o.fail, 0)
            semak.http_get = lambda url, **k: (401, "")
            o = semak.Out()
            with redirect_stdout(io.StringIO()):
                semak.check_video(o, {"VIDEO_URL": "https://youtu.be/-1vUzG8sn3U", "VIDEO_SECONDS": "51 s"})
            self.assertEqual(o.fail, 1)
        finally:
            semak.http_get = orig

    def test_video_too_long_fails(self):
        orig = semak.http_get
        try:
            semak.http_get = lambda url, **k: (200, "{}")
            o = semak.Out()
            with redirect_stdout(io.StringIO()):
                semak.check_video(o, {"VIDEO_URL": "https://youtu.be/-1vUzG8sn3U", "VIDEO_SECONDS": "75 s"})
            self.assertEqual(o.fail, 1)
        finally:
            semak.http_get = orig

    def test_subreddit_member_limit(self):
        orig = semak.http_get
        try:
            def fake(url, **k):
                if "about.json" in url:
                    return 200, json.dumps({"data": {"subreddit_type": "public", "subscribers": 250}})
                return 0, ""
            semak.http_get = fake
            o = semak.Out()
            with redirect_stdout(io.StringIO()):
                semak.check_reddit(o, {"SUBREDDIT_URL": "https://www.reddit.com/r/x/", "POST_URL": ""})
            self.assertGreaterEqual(o.fail, 2)  # 250 members and empty POST_URL
        finally:
            semak.http_get = orig

    def test_blocked_reddit_is_unsure_not_fail(self):
        orig = semak.http_get
        try:
            semak.http_get = lambda url, **k: (403, "blocked")
            o = semak.Out()
            with redirect_stdout(io.StringIO()):
                semak.check_reddit(o, {"SUBREDDIT_URL": "https://www.reddit.com/r/x/", "POST_URL": "https://www.reddit.com/r/x/comments/a/b/"})
            self.assertEqual(o.fail, 0)
            self.assertGreaterEqual(o.unsure, 1)
        finally:
            semak.http_get = orig

    def test_forbidden_name_regex_is_not_in_source(self):
        for f in ("semak.py", "skor.py", "set_video_url.py", "test_tools.py"):
            txt = (Path(__file__).parent / f).read_text(encoding="utf-8")
            self.assertIsNone(semak.NAME_RX.search(txt), f)


class SkorTests(unittest.TestCase):
    def test_stage1_has_no_fail_in_this_project(self):
        self.assertEqual([r for r in skor.stage1() if r[0] == "FAIL"], [])

    def test_stage2_max_is_25_each(self):
        for name, items in skor.stage2().items():
            self.assertEqual(sum(i["max"] for i in items), 25, name)

    def test_count_tests(self):
        self.assertGreaterEqual(skor.count_tests(), 80)


class SetVideoTests(unittest.TestCase):
    def test_rejects_bad_url(self):
        with redirect_stdout(io.StringIO()):
            self.assertEqual(set_video_url.main(["x", "not a url"]), 2)


if __name__ == "__main__":
    unittest.main()
