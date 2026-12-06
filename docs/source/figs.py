import html
F = 'font-family="Liberation Sans, Arial" font-size="11.5"'
E = lambda s: html.escape(s, quote=False)

def seq(width, height, actors, steps):
    """actors: [(name, x)], steps: list of dicts: kind arrow(from,to,label,color,dash) | note(x,w,lines)"""
    x = dict(actors)
    o = [f'<svg viewBox="0 0 {width} {height}" width="{width}" {F}>',
         '<defs><marker id="m" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#333"/></marker></defs>']
    for n, ax in actors:
        o.append(f'<rect x="{ax-60}" y="6" width="120" height="26" rx="4" fill="#eadff5" stroke="#5b2a86"/><text x="{ax}" y="24" text-anchor="middle" font-weight="700">{E(n)}</text>')
        o.append(f'<line x1="{ax}" y1="32" x2="{ax}" y2="{height-6}" stroke="#bbb" stroke-dasharray="3 3"/>')
    y = 58
    for s in steps:
        if s['k'] == 'arrow':
            a, b = x[s['a']], x[s['b']]
            col = s.get('c', '#333'); dash = ' stroke-dasharray="5 3"' if s.get('d') else ''
            o.append(f'<line x1="{a}" y1="{y}" x2="{b + (-3 if b > a else 3)}" y2="{y}" stroke="{col}" stroke-width="1.3"{dash} marker-end="url(#m)"/>')
            tx = (a + b) / 2; w = len(s['t']) * 5.6 + 8
            o.append(f'<rect x="{tx-w/2}" y="{y-16}" width="{w}" height="14" fill="#fff" opacity=".9"/><text x="{tx}" y="{y-5}" text-anchor="middle" fill="{col}">{E(s["t"])}</text>')
            y += 34
        elif s['k'] == 'note':
            nx, w, lines = s['x'], s['w'], s['lines']
            h = 8 + 14 * len(lines)
            o.append(f'<rect x="{nx-w/2}" y="{y-6}" width="{w}" height="{h}" rx="4" fill="#f5f2fa" stroke="#d9d4e4"/>')
            for i, l in enumerate(lines):
                o.append(f'<text x="{nx}" y="{y+8+14*i}" text-anchor="middle" font-size="10.5">{E(l)}</text>')
            y += h + 14
    o.append('</svg>')
    return ''.join(o), y

def fig2():
    s, y = seq(700, 380, [('Trigger', 80), ('createDailyPost', 290), ('Redis', 500), ('Reddit API', 630)], [
        {'k':'arrow','a':'Trigger','b':'createDailyPost','t':'cron 00:00 UTC / menu / onAppInstall'},
        {'k':'arrow','a':'createDailyPost','b':'Redis','t':'GET daily:{date}:post'},
        {'k':'arrow','a':'Redis','b':'createDailyPost','t':'post id found: return it (created=false)','c':'#2e7d4f','d':1},
        {'k':'arrow','a':'createDailyPost','b':'Redis','t':'SET NX daily:{date}:post = pending'},
        {'k':'arrow','a':'Redis','b':'createDailyPost','t':'claim lost: created=false','c':'#b3541e','d':1},
        {'k':'arrow','a':'createDailyPost','b':'Reddit API','t':'submitCustomPost(title, postData {date})'},
        {'k':'arrow','a':'Reddit API','b':'createDailyPost','t':'post id','d':1},
        {'k':'arrow','a':'createDailyPost','b':'Redis','t':'SET daily:{date}:post = post id'},
        {'k':'arrow','a':'createDailyPost','b':'Redis','t':'on error: DEL claim (a retry can post)','c':'#b3541e'},
        {'k':'arrow','a':'createDailyPost','b':'Trigger','t':'{created, postId}','d':1},
    ])
    return s

def fig3():
    s, y = seq(700, 560, [('Client (React)', 90), ('Server (Hono)', 360), ('Redis', 620)], [
        {'k':'arrow','a':'Client (React)','b':'Server (Hono)','t':'GET /api/init  (splash uses ?peek=1)'},
        {'k':'arrow','a':'Server (Hono)','b':'Redis','t':'result, saved run, streak, top 10, ghost, totals'},
        {'k':'arrow','a':'Server (Hono)','b':'Redis','t':'left duel? marker check, forfeit (not on peek)','c':'#b3541e'},
        {'k':'arrow','a':'Server (Hono)','b':'Client (React)','t':'InitResponse (board, savedActions, ...)','d':1},
        {'k':'note','x':225,'w':350,'lines':['Client plays locally with the shared engine:','rolls, choices, animations (no server call per roll)']},
        {'k':'arrow','a':'Client (React)','b':'Server (Hono)','t':'POST /api/duel-start {date, actions}'},
        {'k':'arrow','a':'Server (Hono)','b':'Redis','t':'replay, must end at a duel; save run + marker'},
        {'k':'arrow','a':'Server (Hono)','b':'Client (React)','t':'ok  (4 s timeout; duel opens anyway)','d':1},
        {'k':'arrow','a':'Client (React)','b':'Server (Hono)','t':'POST /api/progress {date, actions}'},
        {'k':'arrow','a':'Server (Hono)','b':'Redis','t':'replay, continues saved run; save; clear marker'},
        {'k':'arrow','a':'Client (React)','b':'Server (Hono)','t':'POST /api/complete {date, actions}'},
        {'k':'arrow','a':'Server (Hono)','b':'Redis','t':'replay: phase = done; HSETNX res; ZADD lb'},
        {'k':'arrow','a':'Server (Hono)','b':'Redis','t':'extras: totals, ghost if rank 1, streak (today)'},
        {'k':'arrow','a':'Server (Hono)','b':'Client (React)','t':'CompleteResponse (rank, streak, top 10)','d':1},
    ])
    return s

def fig4():
    def node(cx, cy, w, t, fill):
        return f'<rect x="{cx-w/2}" y="{cy-18}" width="{w}" height="36" rx="18" fill="{fill}"/><text x="{cx}" y="{cy+5}" text-anchor="middle" fill="#fff" font-weight="700">{t}</text>'
    def lab(x, y, t, a='middle'):
        w = len(t) * 5.4 + 8
        ax = x - w/2 if a == 'middle' else (x if a == 'start' else x - w)
        return f'<rect x="{ax}" y="{y-11}" width="{w}" height="14" fill="#fff" opacity=".92"/><text x="{x}" y="{y}" text-anchor="{a}" font-size="10.5" fill="#333">{E(t)}</text>'
    o = ['<svg viewBox="0 0 700 310" width="700" ' + F + '>',
         '<defs><marker id="n" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#5b2a86"/></marker></defs>',
         '<g fill="none" stroke="#5b2a86" stroke-width="1.4" marker-end="url(#n)">',
         '<path d="M62 112 C40 70 120 70 98 112"/>',
         '<path d="M122 117 L258 60"/>', '<path d="M342 58 L482 114"/>',
         '<path d="M268 70 Q190 120 118 124" stroke-dasharray="4 3"/>',
         '<path d="M130 130 L470 130"/>',
         '<path d="M122 143 L258 205"/>', '<path d="M342 205 L482 146"/>',
         '<path d="M262 228 Q120 270 84 150" stroke-dasharray="4 3"/>',
         '<path d="M520 152 C520 305 80 305 80 152" stroke-dasharray="4 3"/>',
         '<path d="M572 130 L612 130"/>', '</g>',
         node(80,130,100,'roll','#5b2a86'), node(300,40,100,'ghost','#8a5aa8'), node(300,225,100,'treasure','#8a5aa8'),
         node(520,130,100,'duel','#b3541e'), node(650,130,70,'done','#2e7d4f'),
         lab(78,56,'ladder, plain tile'), lab(150,62,'ghost hand + charm','start'),
         lab(420,72,'fight the hand'), lab(185,130,'use charm','start') .replace('x="185"','x="170"') if False else lab(205,112,'use charm'),
         lab(400,124,'hazard / ambush'), lab(150,205,'chest, unused','end'),
         lab(440,200,'accept'), lab(150,262,'skip chest','end'), lab(300,292,'duel won or lost'),
         lab(592,120,'reach 64'),
         '</svg>']
    return ''.join(o)

def fig1():
    def box(x, y, w, h, title, sub='', fill='#fff', stroke='#5b2a86', tw=700):
        s = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="7" fill="{fill}" stroke="{stroke}"/><text x="{x+10}" y="{y+18}" font-weight="700">{E(title)}</text>'
        if sub: s += f'<text x="{x+10}" y="{y+33}" font-size="10" fill="#5b566a">{E(sub)}</text>'
        return s
    o = ['<svg viewBox="0 0 700 380" width="700" ' + F + '>',
         '<defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#5b2a86"/></marker></defs>',
         '<rect x="4" y="4" width="692" height="372" rx="10" fill="#faf8fd" stroke="#d9d4e4"/>',
         '<text x="18" y="24" font-weight="700" fill="#5b2a86">Reddit platform (Devvit Web runtime)</text>',
         box(18, 36, 300, 150, 'Client (web views in the post)'),
         box(30, 70, 130, 40, 'splash.html', 'inline card, tiny', '#f1eef7', '#b9aed0'),
         box(170, 70, 136, 40, 'game.html', 'React 19 expanded game', '#f1eef7', '#b9aed0'),
         box(30, 122, 276, 52, 'Board2D, HouseView (Three.js, lazy)', 'Dice3D, DuelOverlay, Intro, Celebration, sound', '#f1eef7', '#b9aed0'),
         box(382, 36, 300, 150, 'Server (Hono, dist/server/index.cjs)'),
         box(394, 70, 130, 40, '/api routes', 'init, progress, complete', '#f1eef7', '#b9aed0'),
         box(536, 70, 134, 40, '/internal routes', 'menu, cron, install', '#f1eef7', '#b9aed0'),
         box(394, 122, 276, 52, 'core/store.ts (Redis), core/post.ts', 'core/time.ts (UTC helpers)', '#f1eef7', '#b9aed0'),
         box(150, 214, 400, 50, 'Shared engine (src/shared), imported by both sides', 'dailyGenerator, game, duel, party, types, api', '#eadff5'),
         box(30, 300, 190, 56, 'Devvit Redis', 'scores, runs, ghost, streaks', '#fff', '#b3541e'),
         box(255, 300, 190, 56, 'Devvit scheduler', 'cron 0 0 * * * (UTC)', '#fff', '#b3541e'),
         box(480, 300, 190, 56, 'Reddit API', 'submitCustomPost, context', '#fff', '#b3541e'),
         '<line x1="318" y1="90" x2="380" y2="90" stroke="#5b2a86" stroke-width="1.6" marker-end="url(#a)"/><text x="349" y="82" font-size="10" text-anchor="middle">fetch</text>',
         '<line x1="200" y1="186" x2="200" y2="212" stroke="#5b2a86" stroke-width="1.4"/><line x1="500" y1="186" x2="500" y2="212" stroke="#5b2a86" stroke-width="1.4"/>',
         '<line x1="125" y1="298" x2="125" y2="270" stroke="#b3541e" stroke-width="1.3" stroke-dasharray="4 3"/><line x1="125" y1="270" x2="600" y2="270" stroke="#b3541e" stroke-width="1.3" stroke-dasharray="4 3"/><line x1="600" y1="270" x2="600" y2="188" stroke="#b3541e" stroke-width="1.3" stroke-dasharray="4 3"/>',
         '<line x1="350" y1="298" x2="350" y2="270" stroke="#b3541e" stroke-width="1.3" stroke-dasharray="4 3"/>',
         '<line x1="575" y1="298" x2="575" y2="270" stroke="#b3541e" stroke-width="1.3" stroke-dasharray="4 3"/>',
         '</svg>']
    return ''.join(o)
