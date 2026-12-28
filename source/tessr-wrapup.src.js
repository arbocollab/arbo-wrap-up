/*!
 * <tessr-wrapup> - TESSR Yearly Wrap-up 2026, as a web component.
 *
 * Usage:
 *   <script src="tessr-wrapup.js"></script>
 *   <tessr-wrapup></tessr-wrapup>
 *   el.data = json;          // the JSON from the wrap-up endpoint
 *
 * Properties: data, imageBase, slideKinds (read only), index (read only)
 * Methods:    goTo(i), next(), prev(), toPNG(), TessrWrapup.check(json)
 * Events:     close, slidechange { index, kind, total }, error { message } (broken JSON or unknown story),
 *             download { blob, filename } (cancelable: preventDefault() stops the built-in save),
 *             downloaderror { message }
 * Attributes: image-base, hide-close, no-font
 *
 * The file holds no member data. Fields follow the BE spec
 * "TESSR Yearly Wrap-up 2026 Spec".
 */
(function () {
  'use strict';
  if (customElements.get('tessr-wrapup')) return;

  // Pictures (filled in by build.py)
  const ILLU_COVER = '/*@ILLU_COVER@*/';
  const ILLU_TIP = '/*@ILLU_TIP@*/';
  const MARK = '/*@MARK@*/';

  const W = 420, H = 760;
  const ML = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MF = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DL = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const DF = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  // TESSR type. Reviewer and Planner have one fixed type.
  // Artist gets the type whose number is highest against its TYPICAL value (no comparison between members).
  // Each type: name, description, four-letter word, the traits behind the word.
  const TYPES = {
    finisher: ['The Torchbearer', 'You carry the light and keep the flame going, with great motivation, until every piece is complete.', 'FIRE', 'Focused • Inspiring • Resilient • Enduring'],
    solver: ['The Wizard', 'You work through challenges until everything falls into place, using your skills and knowledge.', 'CAST', 'Calm • Adaptable • Solution-Oriented • Tenacious'],
    steady: ['The Guardian', "You're tireless and always present, keeping things flowing steadily and never giving up, whatever the setbacks.", 'TRUE', 'Tireless • Reliable • Unwavering • Ever-Present'],
    eagle: ['The Seer', 'You see what others miss, bringing every piece into focus with your notes and sketches.', 'VIEW', 'Visionary • Intuitive • Eagle-Eyed • Watchful'],
    conductor: ['The Knight', 'You never shy away from your assignments, carrying out every one with a diligence that everyone can rely on.', 'BOLD', 'Balanced • Organised • Laser-Focused • Diligent']
  };
  // Typical yearly numbers for an Artist. Set them from production counts before launch.
  const TYPICAL = { completions: 150, comments: 150, projectsEpisodes: 10 };
  function typeKey(story, d) {
    if (story === 'reviewer') return 'eagle';
    if (story === 'planner') return 'conductor';
    const score = [
      ['finisher', num(d.hero) / TYPICAL.completions],
      ['solver', num(d.comments) / TYPICAL.comments],
      ['steady', (num(d.projects) + num(d.episodes)) / TYPICAL.projectsEpisodes]
    ];
    let best = score[0];
    for (const s of score) if (s[1] > best[1]) best = s; // a tie keeps the earlier type
    return best[0];
  }
  const HERO = {
    artist: { pre: 'You brought', post: ' to life this year', sub: 'Look at you! Creating must be second nature to you!', tile: 'completed' },
    reviewer: { pre: 'You green-lit', post: ' this year', sub: "Give yourself a pat on the back, and your team too! That's no small feat!", tile: 'green-lit' },
    planner: { pre: 'You set in motion', post: ' for your team', sub: "Wow, look at how you've kept the wheels turning all year long!", tile: 'created' }
  };
  // One tip per member, picked at random from the role's list plus the EVERYONE list.
  // The pick is fixed per member: the same ws_user_role_id and year always get the same tip.
  const EVERYONE = [
    ['Set your start page', 'Want a specific page to greet you when you open the app? Just click the star at the top left of any page to make it your start page.'],
    ['Comment notifications', "Less clutter means more focus. Go to the notification icon > Notification Settings > Comments, and switch from 'All Work' to 'My Work.' You can adjust the rest from there too."],
    ['A better search', "Search anything from the search bar at the top right (or press Ctrl+K), then Ctrl+Click a result to open it in a new tab, so you don't lose your current page."]
  ];
  const TIPS = {
    artist: [
      ['My Work > Select mode', "You can now choose multiple pieces at once. Just click the 'Select' box at the top to get started."],
      ['Columns in table view', "Good news! Columns can now be hidden and rearranged. Click the 'Columns' icon in the table's top-right corner to set them up."],
      ['Default sorting', 'No more re-sorting your view every time. You can now set your default sorting in My Settings > Preferences > Sorting.'],
      ['Insights > Assigned comments', "On the 'Comments' page, all your assigned comments are now in one place. No more filtering them yourself!"],
      ...EVERYONE
    ],
    reviewer: [
      ['Frame-accurate annotations', 'While reviewing, you can now annotate directly on a paused frame. Each note leaves a marker on the timeline, so you can jump back to it anytime.'],
      ['Mentioning a frame in a comment', 'Feedback is easier when everyone knows exactly which frame you mean. Mention one in your comment, and clicking it takes you right there, marked in orange on the timeline.'],
      ['Voice note', "Sometimes it's just easier to say it out loud. Record a voice note of up to 5 minutes and skip the long typing. Less confusion too!"],
      ['Assign a comment', "With just an '@', a tick on 'Assign to' and their name, your comment goes straight to the right person, with a notification and a spot in their Insights."],
      ['Download notes', "You don't have to be in Review to collaborate. Just click the download icon at the top left of the player to save your annotations or notes."],
      ['Filter what to review', 'Only want to see certain tasks in Review? Click the settings icon in the top-right corner and go to Preferences > Skip Tasks to choose what to skip.'],
      ['Recommended Playlists', 'Have you tried creating your own to-do list? Go to Studio > Playlist > Recommended Playlists, then just pick a template, set the filters and voilà! Your list is ready and updates in real time.'],
      ['Review without saving a playlist', "You don't have to save a playlist to start reviewing work. Just use it as a filtered list instead: click the template, then click 'Review Tasks.'"],
      ['Shared Playlist', "Your team can now see and review the same playlist as you. Go to Studio > Playlist, open the playlist you want, click Share and select people. It's an easy way to keep everyone on the same page!"],
      ...EVERYONE
    ],
    planner: [
      ['Bulk update', 'Things move faster in tables now. Select your items (Shift+Click picks a whole range at once), then update the field for all of them in one go.'],
      ['Work Distribution', "Balancing your team's workload is easier when you can see how busy each person is. You'll find it under Update > Work Distribution."],
      ['Create a team', 'In case you missed it, you can create a new team in Team Lounge and attach it to a project straight away.'],
      ...EVERYONE
    ]
  };
  function pickTip(story, d) {
    const list = TIPS[story];
    // ws_user_role_id can be a number or any text code, such as "5lz9uep".
    const raw = d.ws_user_role_id;
    const id = typeof raw === 'string' ? raw.trim() : typeof raw === 'number' && isFinite(raw) ? String(raw) : '';
    let n;
    if (!id) n = Math.floor(Math.random() * list.length);
    else {
      let h = 2166136261; // FNV-1a hash of "id-year"
      for (const c of id + '-' + (num(d.year) || 2026)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
      n = (h >>> 0) % list.length;
    }
    return { title: list[n][0], how: list[n][1], n, of: list.length };
  }
  const ORDER = {
    artist: ['cover', 'hero', 'points', 'scene', 'month', 'receipts', 'weekday', 'tip', 'persona', 'card'],
    reviewer: ['cover', 'hero', 'month', 'people', 'receipts', 'weekday', 'tip', 'persona', 'card'],
    planner: ['cover', 'hero', 'month', 'projects', 'entities', 'cycle', 'people', 'tip', 'persona', 'card']
  };
  const DATA_SLIDES = ['hero', 'points', 'scene', 'month', 'people', 'receipts', 'weekday', 'projects', 'entities', 'cycle'];
  const LOOK = {
    cover: ['#3C9BFA', '#fff'], hero: ['#F7941D', '#fff'], points: ['#FEECDC', '#232323'], scene: ['#3C9BFA', '#fff'],
    month: ['#FED664', '#232323'], receipts: ['#1B355E', '#fff'], weekday: ['#FFFFFF', '#232323'], projects: ['#F7941D', '#fff'],
    entities: ['#1B355E', '#fff'], cycle: ['#FED664', '#232323'], people: ['#3C9BFA', '#fff'], tip: ['#F3F5F8', '#232323'],
    persona: ['#1B355E', '#fff'], card: ['#3C9BFA', '#fff'], none: ['#F3F5F8', '#232323']
  };
  // Rules a slide must pass to show. The template hides a slide with no data.
  const LIMIT = { tiles: 2, months: 3 };

  const LOGO = '/*@LOGO@*/'; // from app.tessr.us/img/logo.a5c841d5.svg (build.py adds the classes)

  const CSS = `
:host{display:block;position:relative;width:${W}px;height:${H}px;max-width:100%;max-height:100%;font-family:Lato,ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased;outline:none}
:host([hidden]){display:none}
*{box-sizing:border-box}
.stage[hidden]{display:none}
.stage{position:absolute;left:50%;top:50%;width:${W}px;height:${H}px;transform:translate(-50%,-50%) scale(var(--s,1));transform-origin:center;border-radius:12px;overflow:hidden;background:var(--bg);color:var(--fg);transition:background .3s;user-select:none;-webkit-user-select:none;touch-action:pan-y}
button{font-family:inherit;cursor:pointer}
.top{position:absolute;top:0;left:0;right:0;padding:12px 16px 0;z-index:7;display:flex;flex-direction:column;gap:10px}
.segs{display:flex;gap:4px}
.seg{flex:1;height:4px;border-radius:2px;background:var(--seg-off)}
.seg.on{background:var(--seg-on)}
.bar{display:flex;align-items:center;justify-content:space-between;height:32px}
.logo{height:16px;width:auto;color:var(--fg)}
.logo .lg-face{fill:var(--lg-face,#fff)}
.logo .lg-mark{fill:var(--lg-mark,#f7991c)}
.x{width:32px;height:32px;border-radius:6px;border:0;background:rgba(255,255,255,.25);color:inherit;display:flex;align-items:center;justify-content:center}
.x:hover,.x:focus-visible{background:#FEECDC;color:#F7941D;outline:none}
:host([hide-close]) .x{visibility:hidden}
.tap{position:absolute;top:56px;bottom:0;background:transparent;border:0;padding:0;z-index:5}
.tap:focus-visible{outline:2px solid currentColor;outline-offset:-4px}
.tap.prev{left:0;width:30%}.tap.next{right:0;width:70%}
.slide{position:absolute;inset:0;z-index:6;pointer-events:none;padding:96px 28px 28px;display:flex;flex-direction:column;animation:in .35s ease both}
.slide.tall{padding:110px 28px 32px}
@keyframes in{from{opacity:0;transform:translateY(10px)}}
@media (prefers-reduced-motion:reduce){.slide,.wbtn.unwrap{animation:none}.stage{transition:none}}
.rel{position:relative}
.deco{position:absolute;border-radius:50%}
.front{position:relative;z-index:7;pointer-events:auto}
.fill{flex:1}
.wbtn{height:40px;padding:0 20px;border-radius:6px;font-size:14px;font-weight:700;border:0;transition:background .15s,color .15s}
.wbtn.pri{background:#3C9BFA;color:#fff}.wbtn.pri:hover{background:#2D8DE8}
.wbtn.sec{background:#fff;color:#232323;border:1px solid #D7D7D7}.wbtn.sec:hover{background:#FEECDC;color:#F7941D;border-color:#F7941D}
.wbtn.unwrap{align-self:stretch;height:84px;border-radius:12px;font-size:34px;font-weight:900;letter-spacing:-.5px;background:#fff;color:#232323;animation:unwrap 1.8s ease-in-out infinite}
.wbtn.unwrap:hover{background:#FEECDC;color:#232323}.wbtn.unwrap:active{animation:none;transform:scale(.95)}
@keyframes unwrap{0%{transform:scale(1);box-shadow:0 0 0 0 rgba(255,255,255,.7)}50%{transform:scale(1.035)}100%{transform:scale(1);box-shadow:0 0 0 22px rgba(255,255,255,0)}}
.wbtn:focus-visible{outline:2px solid #F7941D;outline-offset:2px}
.t20{font-size:20px;font-weight:700}
.t30{font-size:30px;line-height:1.15;font-weight:800}
.big{font-size:150px;line-height:1;font-weight:900;letter-spacing:-4px}
.h40{font-size:40px;line-height:1.05;font-weight:900}
.h34{font-size:34px;line-height:1.1;font-weight:900}
.sub20{font-size:20px;line-height:1.35;font-weight:700}
.p18{font-size:18px;line-height:1.4}
.b18{font-size:18px;line-height:1.4;font-weight:700}
.or{color:#F7941D}
.illo{width:240px;height:180px;align-self:center;display:block}
.illo svg{width:100%;height:100%;display:block}
.bars{display:flex;align-items:flex-end;gap:6px}
.col{flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;justify-content:flex-end}
.col .b{width:100%;border-radius:4px 4px 0 0}
.col .l{font-size:11px;font-weight:700}
.col .p{font-size:12px;font-weight:700;color:#6B6B6B}
.pod{flex:1;display:flex;flex-direction:column;align-items:center;gap:10px;height:100%;justify-content:flex-end}
.pod .m{font-size:20px;font-weight:900}
.pod .b{width:100%;border-radius:8px 8px 0 0;color:#fff;display:flex;justify-content:center;padding-top:14px;font-size:48px;font-weight:900}
.tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;flex:1}
.tile{border-radius:8px;padding:18px;display:flex;flex-direction:column;gap:6px}
.tile .n{font-size:44px;line-height:1;font-weight:900}
.tile .l{font-size:15px;line-height:1.3;font-weight:700}
.ents{display:flex;flex-direction:column;gap:12px;flex:1}
.ent{flex:1;border-radius:8px;padding:18px 20px;display:flex;align-items:center;justify-content:space-between}
.ent .l{font-size:22px;font-weight:800}.ent .n{font-size:56px;line-height:1;font-weight:900}
.fast{background:#1B355E;color:#fff;border-radius:8px;padding:20px;display:flex;align-items:center;justify-content:space-between}
.fast .n{font-size:34px;line-height:1;font-weight:900;color:#FED664;white-space:nowrap}
.bubbles{position:relative;height:270px}
.av{position:absolute;border-radius:50%;font-weight:900;display:flex;align-items:center;justify-content:center;border:4px solid #1B355E}
.av img{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}
.av .rk{position:absolute;top:-4px;right:-4px;width:26px;height:26px;border-radius:50%;background:#F7941D;color:#fff;font-size:13px;display:flex;align-items:center;justify-content:center}
.you{position:absolute;left:128px;top:104px;width:96px;height:96px;border-radius:50%;background:#FED664;color:#232323;font-size:22px;font-weight:900;display:flex;align-items:center;justify-content:center;border:4px solid #fff}
.rows{display:flex;flex-direction:column;gap:8px}
.row{display:flex;align-items:center;gap:12px;background:rgba(255,255,255,.16);border-radius:8px;padding:10px 14px}
.row .r{font-size:18px;font-weight:900;width:20px}.row .nm{font-size:18px;font-weight:800;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.row .ln{font-size:14px;font-weight:700;white-space:nowrap}
.tipbox{background:#fff;border:1px solid #D7D7D7;border-radius:8px;padding:16px;display:flex;gap:14px;align-items:flex-start}
.tipic{width:36px;height:36px;flex:none;border-radius:6px;background:#FEECDC;color:#F7941D;display:flex;align-items:center;justify-content:center}
.card{background:#fff;color:#232323;border-radius:12px;padding:22px;display:flex;flex-direction:column;gap:14px}
.card .hd{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.card .ttl{font-size:22px;line-height:1.15;font-weight:900;overflow-wrap:anywhere}
.card .mark{width:44px;height:44px;flex:none}.card .mark svg{width:100%;height:100%;display:block}
.card .roll{font-size:15px;font-weight:700;color:#6B6B6B;margin-top:6px}
.card .type{background:#1B355E;color:#fff;border-radius:8px;padding:16px}
.card .type .k{font-size:13px;font-weight:700;color:#A3D4F5}.card .type .v{font-size:30px;font-weight:900;margin-top:2px}
.stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.stat{background:#F0F7FF;border-radius:8px;padding:12px}
.stat .n{font-size:26px;font-weight:900;color:#3C9BFA}.stat .l{font-size:12px;line-height:1.3;color:#6B6B6B;font-weight:700}
.partner{font-size:13px;color:#6B6B6B}.partner b{color:#232323}
.btns{display:flex;gap:10px}.btns .wbtn{flex:1}
`;

  // ---------- helpers ----------
  // Every number from the JSON becomes a whole number (0.5 rounds up), so slides, the card and the
  // show/hide rules all use the same values. Anything that is not a number counts as 0.
  // Numbers sent as text, such as "342" or "1,234.5", are read as numbers too.
  const toNumber = (v) => {
    if (typeof v === 'number') return v;
    if (typeof v !== 'string') return NaN;
    const t = v.trim();
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) return Number(t.replace(/,/g, ''));
    return NaN;
  };
  const num = (v) => { const n = toNumber(v); return isFinite(n) ? Math.round(n) || 0 : 0; };
  const STORIES = ['artist', 'reviewer', 'planner', 'none'];
  const storyOf = (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v);
  const arr = (v, n) => (Array.isArray(v) ? Array.from({ length: n }, (_, k) => num(v[k])) : null);
  const fmt = (n) => (Math.round(Number(n)) || 0).toLocaleString('en-US');
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const plural = (n, one, many) => (n === 1 ? one : many);
  const str = (v) => (v == null ? '' : String(v));

  const thanks = (name) => 'Thank you' + (name ? ', ' + name + ',' : '') + ' for sharing your story with us';
  const ROLL = 'And... roll credits 🎬';

  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') e.className = v;
        else if (k === 'style') Object.assign(e.style, v);
        else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v);
      }
    }
    for (const c of kids.flat()) {
      if (c == null || c === false) continue;
      e.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return e;
  }
  // Fixed markup from this file only (never member data).
  function raw(html, cls) {
    const t = document.createElement('template');
    t.innerHTML = html;
    const d = document.createElement('div');
    if (cls) d.className = cls;
    d.append(t.content);
    return d;
  }
  const ICON_X = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
  const ICON_BULB = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/></svg>';

  // ---------- JSON -> view model ----------
  // Returns { order: [] } with no error when there is no data yet,
  // and { order: [], error } when the data cannot be a wrap-up.
  function model(json) {
    if (json === null || json === undefined) return { order: [] };
    if (typeof json !== 'object' || Array.isArray(json)) return { order: [], error: 'The data must be one JSON object.' };
    const story = storyOf(json.story);
    if (!STORIES.includes(story)) return { order: [], error: 'Unknown story: ' + String(JSON.stringify(json.story === undefined ? null : json.story)).slice(0, 40) + '.' };
    const d = json;
    const m = {
      story, year: num(d.year) || 2026, name: str(d.display_name).trim(),
      hero: num(d.hero),
      events: arr(d.events_by_month, 12) || Array(12).fill(0),
      points: arr(d.points_by_month, 12),
      topScene: d.top_scene && typeof d.top_scene === 'object' ? { points: num(d.top_scene.points), month: num(d.top_scene.month) } : null,
      // Optional: used only for the line under the most active month(s). Without them the line hides.
      byMonth: { comments: arr(d.comments_by_month, 12), renditions: arr(d.renditions_by_month, 12), statuses: arr(d.statuses_by_month, 12) },
      weekday: arr(d.approvals_by_weekday, 7) || Array(7).fill(0),
      projects: num(d.projects),
      cycle: d.cycle && typeof d.cycle === 'object' ? { avg: num(d.cycle.avg_days), fast: num(d.cycle.fastest_days) } : null,
      entities: (Array.isArray(d.entities_created) ? d.entities_created : [])
        .filter((e) => e && typeof e === 'object')
        .map((e) => ({ level: num(e.level), name: str(e.name), count: num(e.count) }))
        .sort((a, b) => a.level - b.level),
      people: (Array.isArray(d.top_people) ? d.top_people : []).filter((p) => p && typeof p === 'object').slice(0, 3)
    };
    // Highlights tiles: number, words before it, one, many, label on the last card.
    const tile = (n, pre, one, many, card) => ({ n: num(n), pre, one, many, card });
    const shared = [
      tile(d.projects, 'You worked on', 'project', 'projects', 'projects worked on'),
      tile(d.episodes, 'You contributed to', 'episode', 'episodes', 'episodes contributed to')
    ];
    const left = tile(d.comments, 'You left', 'comment', 'comments', 'comments shared');
    m.tiles = story === 'artist' ? [left, tile(d.renditions, 'You uploaded', 'rendition', 'renditions', 'renditions uploaded'), ...shared]
      : story === 'reviewer' ? [left, tile(d.annotations, 'You made', 'annotation', 'annotations', 'annotations made'), ...shared]
        : [];
    m.tiles = m.tiles.filter((t) => t.n > 0);
    m.ents = m.entities.filter((e) => e.count > 0);
    // The studio's own name for the episode level, such as "Episodes".
    const lv3 = m.entities.find((e) => e.level === 3 && e.name.trim());
    m.levelName = lv3 ? lv3.name.trim().toLowerCase() : 'episodes';
    const pointsTotal = m.points ? sum(m.points) : 0;
    m.pointsTotal = pointsTotal;
    m.show = {
      hero: m.hero > 0,
      points: pointsTotal > 0,
      scene: !!(m.topScene && m.topScene.points > 0 && m.topScene.month >= 1 && m.topScene.month <= 12),
      month: m.events.filter((v) => v > 0).length >= LIMIT.months,
      people: m.people.length > 0,
      receipts: m.tiles.length >= LIMIT.tiles,
      weekday: sum(m.weekday) > 0,
      projects: m.projects > 0,
      entities: m.ents.length > 0,
      cycle: !!(m.cycle && m.cycle.avg > 0)
    };
    if (story !== 'none') {
      m.type = TYPES[typeKey(story, d)];
      m.tip = pickTip(story, d);
    }
    m.order = story === 'none' ? ['none'] : ORDER[story].filter((k) => m.show[k] !== false);
    m.dataSlides = story === 'none' ? 0 : ORDER[story].filter((k) => m.show[k] === true).length;
    return m;
  }

  // ---------- spec check (used by the demo, handy for FE tests) ----------
  function check(json) {
    const out = [];
    const err = (path, msg) => out.push({ level: 'error', path, msg });
    const warn = (path, msg) => out.push({ level: 'warn', path, msg });
    if (!json || typeof json !== 'object' || Array.isArray(json)) { err('', 'The JSON must be one object.'); return out; }
    const isNum = (v) => typeof v === 'number' && isFinite(v);
    // A number sent as text works, so it is a warning, not an error.
    const numOk = (path, v) => {
      if (isNum(v)) return true;
      if (typeof v === 'string' && isFinite(toNumber(v))) { warn(path, 'Sent as text ("' + v.slice(0, 20) + '"). It works, but send a number.'); return true; }
      err(path, 'Must be a number.');
      return false;
    };
    const needNum = (k) => { if (!(k in json)) err(k, 'Missing.'); else if (numOk(k, json[k]) && toNumber(json[k]) < 0) warn(k, 'Below 0.'); };
    const needArr = (k, n, nullable) => {
      if (!(k in json)) { err(k, 'Missing.'); return; }
      if (json[k] === null && nullable) return;
      if (!Array.isArray(json[k])) { err(k, nullable ? 'Must be an array of ' + n + ' numbers, or null.' : 'Must be an array of ' + n + ' numbers.'); return; }
      if (json[k].length !== n) err(k, 'Must have ' + n + ' numbers, has ' + json[k].length + '.');
      if (json[k].some((v) => !isNum(v))) {
        if (json[k].every((v) => isNum(v) || (typeof v === 'string' && isFinite(toNumber(v))))) warn(k, 'Some items are sent as text. They work, but send numbers.');
        else err(k, 'Every item must be a number.');
      }
    };
    const needPeople = () => {
      const k = 'top_people';
      if (!(k in json)) { err(k, 'Missing.'); return; }
      if (!Array.isArray(json[k])) { err(k, 'Must be an array.'); return; }
      if (json[k].length > 3) warn(k, 'Has ' + json[k].length + ' people. Only the first 3 show.');
      json[k].forEach((p, i) => {
        const at = k + '[' + i + ']';
        if (!p || typeof p !== 'object') { err(at, 'Must be an object.'); return; }
        if (typeof p.display_name !== 'string' || !p.display_name) err(at + '.display_name', 'Must be text.');
        numOk(at + '.count', p.count);
        if (typeof p.initial !== 'string' || !p.initial) err(at + '.initial', 'Must be text.');
        if (!p.color || typeof p.color !== 'object') err(at + '.color', 'Must be { bgColor, textColor }.');
        else {
          if (!/^#[0-9a-f]{3,8}$/i.test(str(p.color.bgColor))) err(at + '.color.bgColor', 'Must be a hex colour.');
          if (!/^#[0-9a-f]{3,8}$/i.test(str(p.color.textColor))) err(at + '.color.textColor', 'Must be a hex colour.');
        }
        if (!('profile_image' in p)) err(at + '.profile_image', 'Missing. Send null when there is no picture.');
        else if (p.profile_image !== null && typeof p.profile_image !== 'string') err(at + '.profile_image', 'Must be a URL or null.');
      });
    };
    const story = storyOf(json.story);
    if (!STORIES.includes(story)) { err('story', 'Must be one of: ' + STORIES.join(', ') + '. The component shows nothing and sends an error event.'); return out; }
    if (story !== json.story) warn('story', 'Send "' + story + '" in lower case. It works as sent.');
    const id = json.ws_user_role_id;
    if (!('ws_user_role_id' in json)) err('ws_user_role_id', 'Missing.');
    else if (!(isNum(id) || (typeof id === 'string' && id.trim()))) err('ws_user_role_id', 'Must be a number or a text code.');
    needNum('year');
    if (story === 'none') {
      const extra = Object.keys(json).filter((k) => !['ws_user_role_id', 'year', 'story'].includes(k));
      if (extra.length) warn(extra.join(', '), 'A "none" story needs no other fields.');
      return out;
    }
    if (typeof json.display_name !== 'string' || !json.display_name.trim()) err('display_name', 'Must be text.');
    needNum('hero'); needArr('events_by_month', 12);
    // Optional arrays: checked only when sent.
    ['comments_by_month', story === 'artist' ? 'renditions_by_month' : 'statuses_by_month'].forEach((k) => { if (k in json) needArr(k, 12, true); });
    if (story === 'artist') {
      needArr('points_by_month', 12, true);
      if (!('top_scene' in json)) err('top_scene', 'Missing.');
      else if (json.top_scene !== null) {
        if (typeof json.top_scene !== 'object') err('top_scene', 'Must be { points, month } or null.');
        else {
          numOk('top_scene.points', json.top_scene.points);
          const mo = toNumber(json.top_scene.month);
          if (!(mo >= 1 && mo <= 12)) err('top_scene.month', 'Must be 1 to 12.');
          else numOk('top_scene.month', json.top_scene.month);
        }
      }
      ['comments', 'renditions', 'projects', 'episodes'].forEach(needNum);
      needArr('approvals_by_weekday', 7);
    }
    if (story === 'reviewer') {
      needPeople();
      ['comments', 'annotations', 'projects', 'episodes'].forEach(needNum);
      needArr('approvals_by_weekday', 7);
    }
    if (story === 'planner') {
      needNum('projects');
      if (!Array.isArray(json.entities_created)) err('entities_created', 'Must be an array of { level, name, count }.');
      else {
        const lv = json.entities_created.map((e) => e && e.level);
        [2, 3, 4].forEach((l) => { if (!lv.includes(l)) err('entities_created', 'Level ' + l + ' is missing. Send all 3 levels, with count 0 when none.'); });
        json.entities_created.forEach((e, i) => {
          if (!e || typeof e !== 'object') { err('entities_created[' + i + ']', 'Must be an object.'); return; }
          if (typeof e.name !== 'string' || !e.name) err('entities_created[' + i + '].name', 'Must be text.');
          numOk('entities_created[' + i + '].count', e.count);
        });
      }
      if (!('cycle' in json)) err('cycle', 'Missing.');
      else if (json.cycle !== null) {
        if (typeof json.cycle !== 'object') err('cycle', 'Must be { avg_days, fastest_days } or null.');
        else {
          numOk('cycle.avg_days', json.cycle.avg_days);
          numOk('cycle.fastest_days', json.cycle.fastest_days);
          if ('longest_days' in json.cycle) err('cycle.longest_days', 'Never send the longest.');
        }
      }
      needPeople();
    }
    ['project_name', 'scene_name', 'thumbnail', 'rank', 'reward'].forEach((k) => { if (k in json) err(k, 'Never send this field.'); });
    const m = model(json);
    if (m.dataSlides < 3) warn('story', 'Only ' + m.dataSlides + ' data slides have numbers. BE should send "none" instead.');
    return out;
  }

  // ---------- the element ----------
  class TessrWrapup extends HTMLElement {
    static check(json) { return check(json); }

    constructor() {
      super();
      this._data = null;
      this._i = 0;
      this._m = model(null); // nothing shows until data is set
      const root = this.attachShadow({ mode: 'open' });
      root.append(h('style', null, CSS));
      this._stage = h('div', { class: 'stage', part: 'stage' });
      root.append(this._stage);
      this._onKey = this._onKey.bind(this);
      this._ro = new ResizeObserver(() => this._fit());
      let sx = null, sy = null;
      this._stage.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
      this._stage.addEventListener('pointerup', (e) => {
        if (sx == null) return;
        const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { this._swiped = true; dx < 0 ? this.next() : this.prev(); }
      });
    }

    connectedCallback() {
      if (!this.hasAttribute('tabindex')) this.tabIndex = 0;
      if (!this.hasAttribute('role')) this.setAttribute('role', 'region');
      if (!this.hasAttribute('aria-label')) this.setAttribute('aria-label', 'Your TESSR wrap-up');
      if (!this.hasAttribute('no-font') && !document.querySelector('link[data-tessr-wrapup-font]')) {
        document.head.append(h('link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Lato:wght@400;700;800;900&display=swap', 'data-tessr-wrapup-font': '' }));
      }
      window.addEventListener('keydown', this._onKey);
      this._ro.observe(this);
      this._render();
    }
    disconnectedCallback() {
      window.removeEventListener('keydown', this._onKey);
      this._ro.disconnect();
    }

    get data() { return this._data; }
    set data(v) {
      let j = v, bad = '';
      if (typeof j === 'string') { try { j = JSON.parse(j); } catch (e) { j = null; bad = 'The data is not valid JSON.'; } }
      this._data = j;
      this._m = bad ? { order: [], error: bad } : model(j);
      this._i = 0;
      this._render();
      // Broken JSON or an unknown story: the component shows nothing. TESSR should hide the entry point and log it.
      if (this._m.error) this._emit('error', { message: this._m.error });
    }
    get imageBase() { return this.getAttribute('image-base') || ''; }
    set imageBase(v) { if (v) this.setAttribute('image-base', v); else this.removeAttribute('image-base'); this._render(); }
    get slideKinds() { return this._m.order.slice(); }
    // The TESSR type and tip this member gets, or null for a "none" story.
    get picks() {
      const m = this._m;
      return m.type ? { type: m.type[0], tip: m.tip.title, tipNumber: m.tip.n + 1, tipCount: m.tip.of } : null;
    }
    get index() { return this._i; }
    goTo(i) {
      const n = Math.max(0, Math.min(this._m.order.length - 1, Number(i) || 0));
      if (n === this._i) return;
      this._i = n;
      this._render();
    }
    next() { this.goTo(this._i + 1); }
    prev() { this.goTo(this._i - 1); }

    _emit(name, detail) { this.dispatchEvent(new CustomEvent(name, { detail })); }
    _fit() {
      const w = this.clientWidth, hh = this.clientHeight;
      if (!w || !hh) return;
      this._stage.style.setProperty('--s', Math.min(w / W, hh / H));
    }
    _onKey(e) {
      if (!this.isConnected || !this.getClientRects().length) return;
      const a = e.composedPath()[0];
      if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
      if (e.key === 'ArrowRight') { this.next(); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { this.prev(); e.preventDefault(); }
    }
    _img(url) {
      const u = str(url).trim();
      if (!u) return '';
      if (/^https?:\/\//i.test(u) || /^data:image\//i.test(u) || u.startsWith('/')) return u;
      if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return ''; // other schemes are not allowed
      const base = this.imageBase;
      return base ? base.replace(/\/+$/, '') + '/' + u.replace(/^\/+/, '') : u;
    }

    _render() {
      if (!this.isConnected) return;
      const m = this._m;
      if (!m.order.length) { this._stage.replaceChildren(); this._stage.hidden = true; return; }
      this._stage.hidden = false;
      const i = Math.min(this._i, m.order.length - 1);
      this._i = i;
      const kind = m.order[i];
      const look = LOOK[kind];
      const light = look[1] === '#fff';
      const st = this._stage;
      st.style.setProperty('--bg', look[0]);
      st.style.setProperty('--fg', look[1]);
      st.style.setProperty('--seg-on', light ? '#fff' : '#232323');
      st.style.setProperty('--seg-off', light ? 'rgba(255,255,255,.35)' : 'rgba(35,35,35,.18)');
      // The logo mark is orange: on an orange slide, show it white with an orange face.
      const orange = look[0] === '#F7941D';
      st.style.setProperty('--lg-mark', orange ? '#fff' : '#f7991c');
      st.style.setProperty('--lg-face', orange ? '#F7941D' : '#fff');
      st.replaceChildren();

      const top = h('div', { class: 'top' },
        h('div', { class: 'segs', 'aria-hidden': 'true' }, m.order.map((_, n) => h('div', { class: n <= i ? 'seg on' : 'seg' }))),
        h('div', { class: 'bar' },
          raw(LOGO).firstChild,
          (() => { const b = h('button', { class: 'x', type: 'button', 'aria-label': 'Close', onclick: () => this._emit('close') }); b.innerHTML = ICON_X; return b; })()
        )
      );
      st.append(top);
      if (m.order.length > 1) {
        st.append(h('button', { class: 'tap prev', type: 'button', 'aria-label': 'Previous slide', onclick: () => { if (this._swiped) { this._swiped = false; return; } this.prev(); } }));
        st.append(h('button', { class: 'tap next', type: 'button', 'aria-label': 'Next slide', onclick: () => { if (this._swiped) { this._swiped = false; return; } this.next(); } }));
      }
      const slide = this['_s_' + kind](m);
      slide.setAttribute('aria-live', 'polite');
      st.append(slide);
      this._fit();
      this._emit('slidechange', { index: i, kind, total: m.order.length });
    }

    // ---------- slides ----------
    _s_cover(m) {
      return h('div', { class: 'slide' },
        h('div', { class: 'deco', style: { left: '-60px', right: '-60px', bottom: '-180px', height: '420px', background: '#FED664' } }),
        h('div', { class: 'deco', style: { left: '-140px', right: '120px', bottom: '-250px', height: '420px', background: '#F7941D' } }),
        h('div', { class: 'deco', style: { left: '160px', right: '-160px', bottom: '-280px', height: '420px', background: '#1B355E' } }),
        h('div', { class: 'sub20 rel' }, "Every great story has a main character. And right now, it's you" + (m.name ? ', ' + m.name : '') + '!'),
        h('div', { class: 'rel', style: { fontSize: '52px', lineHeight: '1', fontWeight: 900, letterSpacing: '-1.2px', marginTop: '14px' } }, 'Ready to unwrap your story?'),
        (() => { const d = raw(ILLU_COVER, 'illo rel'); d.style.marginTop = '28px'; return d; })(),
        h('div', { class: 'fill' }),
        h('button', { class: 'wbtn unwrap front', type: 'button', onclick: () => this.next() }, 'Unwrap')
      );
    }
    _s_hero(m) {
      const c = HERO[m.story]; const n = fmt(m.hero);
      const size = n.length > 5 ? 88 : n.length > 4 ? 104 : 140;
      return h('div', { class: 'slide tall' },
        h('div', { class: 'deco', style: { width: '340px', height: '340px', background: 'rgba(255,255,255,.18)', right: '-110px', top: '150px' } }),
        h('div', { class: 't30 rel' }, c.pre),
        h('div', { class: 'big rel', style: { fontSize: size + 'px', marginTop: '4px' } }, n),
        h('div', { class: 't30 rel' }, plural(m.hero, 'piece', 'pieces') + c.post),
        h('div', { class: 'fill' }),
        h('div', { class: 'sub20 rel' }, c.sub)
      );
    }
    _bars(vals, opts) {
      const mx = Math.max(1, ...vals);
      return h('div', { class: 'bars', style: { height: opts.height + 'px', gap: (opts.gap || 6) + 'px' } },
        vals.map((v, k) => h('div', { class: 'col' },
          opts.pct ? h('div', { class: 'p' }, opts.pct[k]) : null,
          h('div', { class: 'b', style: { height: (Math.round(v / mx * (opts.scale || 88)) + 4) + '%', background: opts.color(v, k, mx) } }),
          h('div', { class: 'l' }, opts.labels[k])
        ))
      );
    }
    _s_points(m) {
      const mx = Math.max(...m.points);
      return h('div', { class: 'slide', style: { gap: '12px' } },
        h('div', { style: { fontSize: '36px', lineHeight: '1.08', fontWeight: 900 } }, 'In total, you collected ', h('span', { class: 'or' }, fmt(m.pointsTotal)), plural(m.pointsTotal, ' target point', ' target points')),
        h('div', { class: 'b18' }, m.show.scene ? 'Can you guess your highest score?' : 'Every point is work you moved forward.'),
        h('div', { class: 'fill' }),
        this._bars(m.points, { height: 260, labels: ML.map((x) => x[0]), color: (v) => (v === mx ? '#F7941D' : '#232323') })
      );
    }
    _s_scene(m) {
      return h('div', { class: 'slide tall', style: { gap: '12px' } },
        h('div', { class: 'deco', style: { width: '300px', height: '300px', background: '#FED664', right: '-150px', top: '330px' } }),
        h('div', { class: 't30 rel' }, m.show.points ? 'Drumroll… it was' : 'Your highest score was'),
        h('div', { class: 'big rel' }, fmt(m.topScene.points)),
        h('div', { class: 't30 rel' }, plural(m.topScene.points, 'target point!', 'target points!')),
        h('div', { class: 'fill' }),
        h('div', { class: 'sub20 rel', style: { maxWidth: '260px' } }, 'Psst… you earned it in ' + MF[m.topScene.month - 1] + ". What's your secret?")
      );
    }
    _topMonths(m, n) {
      return m.events.map((v, k) => [v, k]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, n).map((x) => x[1]);
    }
    // The line under the most active month(s). It uses only the numbers that were sent.
    _monthLine(m, top) {
      const total = (k) => (m.byMonth[k] ? sum(top.map((n) => m.byMonth[k][n])) : 0);
      const c = total('comments'), r = total('renditions'), s = total('statuses');
      const times = 'commented ' + fmt(c) + plural(c, ' time', ' times');
      const statuses = 'updated ' + fmt(s) + plural(s, ' status', ' statuses');
      const month = MF[top[0]];
      const [lead, parts] = m.story === 'artist' ? ['In those months', [c && times, r && 'uploaded ' + fmt(r) + plural(r, ' rendition', ' renditions')]]
        : m.story === 'reviewer' ? ['During ' + month, [c && times, s && statuses]]
          : ['In ' + month, [s && statuses, c && 'shared ' + fmt(c) + plural(c, ' comment', ' comments')]];
      const on = parts.filter(Boolean);
      return on.length ? h('div', { class: 'b18' }, lead + ', you ' + on.join(' and ') + '.') : null;
    }
    _s_month(m) {
      const podium = m.story === 'artist';
      const top = this._topMonths(m, podium ? 3 : 1);
      if (podium) {
        const pc = { 1: ['#F7941D', 88], 2: ['#3C9BFA', 64], 3: ['#1B355E', 46] };
        return h('div', { class: 'slide', style: { gap: '12px' } },
          h('div', { class: 'h34' }, MF[top[0]] + ', ' + MF[top[1]] + ', and ' + MF[top[2]] + ' were your 3 most active months'),
          this._monthLine(m, top),
          h('div', { class: 'fill' }),
          h('div', { class: 'bars', style: { height: '300px', gap: '10px' } },
            [1, 0, 2].map((n) => h('div', { class: 'pod' },
              h('div', { class: 'm' }, MF[top[n]]),
              h('div', { class: 'b', style: { height: pc[n + 1][1] + '%', background: pc[n + 1][0] } }, String(n + 1))
            ))
          )
        );
      }
      return h('div', { class: 'slide', style: { gap: '12px' } },
        h('div', { class: 'h40' }, MF[top[0]] + ' was your most active month'),
        this._monthLine(m, top),
        h('div', { class: 'fill' }),
        this._bars(m.events, { height: 300, labels: ML.map((x) => x[0]), color: (v, k) => (top.includes(k) ? '#F7941D' : '#232323') })
      );
    }
    _s_receipts(m) {
      const tc = [['#F7941D', '#fff'], ['#FFFFFF', '#232323'], ['#FED664', '#232323'], ['#3C9BFA', '#fff']];
      return h('div', { class: 'slide', style: { gap: '20px' } },
        h('div', { class: 'h34' }, "There's more to your story. It doesn't end there!"),
        h('div', { class: 'tiles' }, m.tiles.map((t, n) => h('div', { class: 'tile', style: { background: tc[n][0], color: tc[n][1] } },
          h('div', { class: 'l' }, t.pre), h('div', { class: 'n' }, fmt(t.n)), h('div', { class: 'l' }, plural(t.n, t.one, t.many))
        )))
      );
    }
    _s_weekday(m) {
      const wv = m.weekday, total = sum(wv), mx = Math.max(...wv), wi = wv.indexOf(mx), wp = Math.round(mx / total * 100);
      const line = m.story === 'artist' ? wp + '% of your pieces got the green light on this day.' : 'You green-lit ' + wp + '% of the pieces on this day.';
      return h('div', { class: 'slide', style: { gap: '12px' } },
        h('div', { class: 'h40' }, h('span', { class: 'or' }, DF[wi]), ' is your green-light day'),
        h('div', { class: 'b18' }, line),
        h('div', { class: 'fill' }),
        this._bars(wv, { height: 280, gap: 10, scale: 82, labels: DL, pct: wv.map((v) => Math.round(v / total * 100) + '%'), color: (v, k) => (k === wi ? '#F7941D' : '#A3D4F5') })
      );
    }
    _s_projects(m) {
      return h('div', { class: 'slide tall' },
        h('div', { class: 'deco', style: { width: '340px', height: '340px', background: 'rgba(255,255,255,.18)', right: '-110px', top: '150px' } }),
        h('div', { class: 't30 rel' }, 'You handled'),
        h('div', { class: 'big rel', style: { marginTop: '4px' } }, fmt(m.projects)),
        h('div', { class: 't30 rel' }, m.projects === 1 ? 'project this year' : 'projects this year'),
        h('div', { class: 'fill' }),
        h('div', { class: 'sub20 rel' }, 'Your plans went well, turning every story into something better!')
      );
    }
    _s_entities(m) {
      const ec = [['#FED664', '#232323'], ['#3C9BFA', '#fff'], ['#F7941D', '#fff']];
      return h('div', { class: 'slide', style: { gap: '20px' } },
        h('div', { class: 'h34' }, 'Your plans tell their own story'),
        h('div', { class: 'ents' }, m.ents.slice(0, 3).map((e, n) => h('div', { class: 'ent', style: { background: ec[n][0], color: ec[n][1] } },
          h('div', { class: 'l' }, e.name), h('div', { class: 'n' }, fmt(e.count))
        )))
      );
    }
    _s_cycle(m) {
      return h('div', { class: 'slide', style: { gap: '16px' } },
        h('div', { class: 't30' }, 'On average, your ' + m.levelName + ' took'),
        h('div', { style: { display: 'flex', alignItems: 'baseline', gap: '12px' } }, h('div', { class: 'big' }, fmt(m.cycle.avg)), h('div', { class: 't30' }, m.cycle.avg === 1 ? 'day' : 'days')),
        h('div', { class: 'fill' }),
        m.cycle.fast > 0 ? h('div', { class: 'fast' }, h('div', { class: 'b18' }, 'The fastest one?'), h('div', { class: 'n' }, fmt(m.cycle.fast) + (m.cycle.fast === 1 ? ' day' : ' days'))) : null
      );
    }
    _avatar(p, pos, rank) {
      const c = p.color && typeof p.color === 'object' ? p.color : {};
      const okHex = (v, d) => (/^#[0-9a-f]{3,8}$/i.test(str(v)) ? v : d);
      const box = h('div', { class: 'av', style: { left: pos.x + 'px', top: pos.y + 'px', width: pos.s + 'px', height: pos.s + 'px', fontSize: pos.f + 'px', background: okHex(c.bgColor, '#fff'), color: okHex(c.textColor, '#3C9BFA') } });
      const initial = str(p.initial).slice(0, 3) || str(p.display_name).slice(0, 1).toUpperCase();
      const src = this._img(p.profile_image);
      if (src) {
        const img = h('img', { src, alt: '' });
        img.addEventListener('error', () => img.replaceWith(document.createTextNode(initial)));
        box.append(img);
      } else box.append(initial);
      box.append(h('span', { class: 'rk' }, String(rank)));
      return box;
    }
    _s_people(m) {
      const pos = [{ x: 228, y: 0, s: 120, f: 36 }, { x: 236, y: 156, s: 96, f: 28 }, { x: 24, y: 64, s: 84, f: 24 }];
      const rev = m.story === 'reviewer';
      const line = (c) => (rev ? fmt(c) + (c === 1 ? ' piece assigned' : ' pieces assigned') : fmt(c) + (c === 1 ? ' process shared' : ' processes shared'));
      return h('div', { class: 'slide', style: { gap: '12px' } },
        h('div', { style: { fontSize: '32px', lineHeight: '1.1', fontWeight: 900 } }, "Guess who you've worked with the most this year"),
        h('div', { style: { fontSize: '16px', lineHeight: '1.4', fontWeight: 700 } }, 'Perhaps a little celebration is in order?'),
        h('div', { class: 'bubbles' }, m.people.map((p, n) => this._avatar(p, pos[n], n + 1)), h('div', { class: 'you' }, 'You')),
        h('div', { class: 'rows' }, m.people.map((p, n) => h('div', { class: 'row' },
          h('div', { class: 'r' }, String(n + 1)), h('div', { class: 'nm' }, str(p.display_name)), h('div', { class: 'ln' }, line(num(p.count)))
        )))
      );
    }
    _s_tip(m) {
      const t = m.tip;
      const ic = h('div', { class: 'tipic' }); ic.innerHTML = ICON_BULB;
      return h('div', { class: 'slide', style: { gap: '16px' } },
        raw(ILLU_TIP, 'illo'),
        h('div', { style: { fontSize: '32px', lineHeight: '1.1', fontWeight: 900 } }, 'A little look behind the scenes'),
        h('div', { class: 'p18' }, 'One small thing that can save you time in ' + (m.year + 1) + '.'),
        h('div', { class: 'tipbox' }, ic, h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
          h('div', { style: { fontSize: '16px', fontWeight: 700 } }, t.title),
          h('div', { style: { fontSize: '14px', lineHeight: '1.45', color: '#6B6B6B' } }, t.how)
        ))
      );
    }
    _s_persona(m) {
      const t = m.type;
      return h('div', { class: 'slide', style: { gap: '14px' } },
        h('div', { class: 'deco', style: { width: '300px', height: '300px', background: '#F7941D', opacity: '.9', right: '-120px', top: '-80px' } }),
        h('div', { class: 'deco', style: { width: '260px', height: '260px', background: '#3C9BFA', left: '-90px', bottom: '-110px' } }),
        h('div', { class: 'b18 rel' }, 'Bringing your story to life, you became'),
        h('div', { class: 'rel', style: { fontSize: '56px', lineHeight: '1', fontWeight: 900, letterSpacing: '-1px' } }, t[0]),
        h('div', { class: 'p18 rel' }, t[1]),
        h('div', { class: 'rel', style: { fontSize: '44px', lineHeight: '1', fontWeight: 900, letterSpacing: '2px', color: '#FED664', marginTop: '18px' } }, t[2]),
        h('div', { class: 'b18 rel' }, t[3])
      );
    }
    _cardStats(m) {
      const hero = m.show.hero ? [{ n: fmt(m.hero), l: plural(m.hero, 'piece ', 'pieces ') + HERO[m.story].tile }] : [];
      const am = m.show.month ? [{ n: ML[this._topMonths(m, 1)[0]], l: 'your most active month' }] : [];
      const tiles = (k) => m.tiles.slice(0, k).map((t) => ({ n: fmt(t.n), l: t.card }));
      let out;
      if (m.story === 'artist') out = hero.concat(m.show.points ? [{ n: fmt(m.pointsTotal), l: 'target points collected' }] : []).concat(tiles(m.show.points ? 1 : 2)).concat(am);
      else if (m.story === 'reviewer') out = hero.concat(tiles(2)).concat(am);
      else {
        const ep = m.ents.find((e) => e.level === 3) || m.ents[0];
        out = hero.concat(m.show.projects ? [{ n: fmt(m.projects), l: 'projects handled' }] : [])
          .concat(ep ? [{ n: fmt(ep.count), l: ep.name.toLowerCase() + ' created' }] : []).concat(am);
      }
      return out.slice(0, 4);
    }
    _s_card(m) {
      const mark = raw(MARK, 'mark');
      return h('div', { class: 'slide', style: { padding: '84px 20px 20px', gap: '14px' } },
        h('div', { class: 'card front' },
          h('div', { class: 'hd' }, h('div', null, h('div', { class: 'ttl' }, thanks(m.name)), h('div', { class: 'roll' }, ROLL)), mark),
          h('div', { class: 'type' }, h('div', { class: 'k' }, 'Your type'), h('div', { class: 'v' }, m.type[0])),
          h('div', { class: 'stats' }, this._cardStats(m).map((k) => h('div', { class: 'stat' }, h('div', { class: 'n' }, k.n), h('div', { class: 'l' }, k.l)))),
          m.people.length ? h('div', { class: 'partner' }, 'Co-star: ', h('b', null, str(m.people[0].display_name))) : null
        ),
        h('div', { class: 'fill' }),
        h('div', { class: 'btns front' },
          h('button', { class: 'wbtn sec', type: 'button', onclick: (e) => this._download(e.currentTarget) }, 'Download image'),
          h('button', { class: 'wbtn pri', type: 'button', onclick: () => this._emit('close') }, 'Back to TESSR')
        )
      );
    }

    // ---------- card image (PNG, 1080 x 1350) ----------
    async toPNG() {
      const m = this._m;
      if (!m.type) throw new Error(m.error || 'This story has no card.');
      const LW = 420, LH = 525, K = 1080 / LW;
      const cv = document.createElement('canvas');
      cv.width = 1080; cv.height = Math.round(LH * K);
      const c = cv.getContext('2d');
      c.scale(K, K);
      c.textBaseline = 'top';
      const FF = 'Lato, ui-sans-serif, system-ui, sans-serif';
      try { await Promise.all(['400 13px Lato', '700 13px Lato', '900 22px Lato'].map((f) => document.fonts.load(f))); } catch (e) { /* use the fallback font */ }
      const svgImg = (svg) => new Promise((res) => {
        const i = new Image();
        i.onload = () => res(i); i.onerror = () => res(null);
        i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      });
      const font = (w, s) => { c.font = w + ' ' + s + 'px ' + FF; };
      const box = (x, y, w, hh, r, fill) => {
        c.beginPath();
        c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + hh, r); c.arcTo(x + w, y + hh, x, y + hh, r);
        c.arcTo(x, y + hh, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
        c.fillStyle = fill; c.fill();
      };
      const fit = (t, max) => {
        if (c.measureText(t).width <= max) return t;
        while (t.length > 1 && c.measureText(t + '…').width > max) t = t.slice(0, -1);
        return t + '…';
      };
      const wrap = (t, max, n) => {
        const out = []; let cur = '';
        for (const w of t.split(' ')) {
          const nx = cur ? cur + ' ' + w : w;
          if (!cur || c.measureText(nx).width <= max) cur = nx; else { out.push(cur); cur = w; }
        }
        if (cur) out.push(cur);
        if (out.length > n) { const rest = out.slice(n - 1).join(' '); out.length = n - 1; out.push(fit(rest, max)); }
        return out;
      };
      const text = (t, x, y, w, s, color) => { font(w, s); c.fillStyle = color; c.fillText(t, x, y); };

      // Background and shapes (same as the intro slide)
      c.fillStyle = '#3C9BFA'; c.fillRect(0, 0, LW, LH);
      [['#FED664', 210, 495, 270], ['#F7941D', 80, 565, 220], ['#1B355E', 370, 595, 210]].forEach(([col, cx, cy, rx]) => {
        c.beginPath(); c.ellipse(cx, cy, rx, 210, 0, 0, Math.PI * 2); c.fillStyle = col; c.fill();
      });
      const logo = await svgImg(LOGO.replace(/currentColor/g, '#fff').replace('class="lg-face"', 'fill="#fff"').replace('class="lg-mark"', 'fill="#f7991c"'));
      if (logo) c.drawImage(logo, 20, 20, 16 * 444.38 / 72.36, 16);

      // Card
      const stats = this._cardStats(m);
      const rows = Math.ceil(stats.length / 2);
      const P = 22, CW = 380, IW = CW - P * 2;
      const statsH = rows ? rows * 76 + (rows - 1) * 10 : 0;
      const partner = m.people.length ? str(m.people[0].display_name) : '';
      // Title: at most 3 lines. A very long name is cut, never the thank-you itself.
      font(900, 22);
      const TW = IW - 56;
      let nm = m.name, title = wrap(thanks(nm), TW, 99);
      while (nm.length > 1 && (title.length > 3 || title.some((t) => c.measureText(t).width > TW))) {
        nm = nm.replace(/…$/, '').slice(0, -1).trim() + '…';
        title = wrap(thanks(nm), TW, 99);
      }
      const HH = title.length * 25 + 24;
      const CH = P + HH + 14 + 80 + (rows ? 14 + statsH : 0) + (partner ? 14 + 18 : 0) + P;
      const X = 20, Y = Math.max(52, Math.round((LH - CH) / 2) + 10);
      c.save(); c.shadowColor = 'rgba(0,0,0,.16)'; c.shadowBlur = 24; c.shadowOffsetY = 8;
      box(X, Y, CW, CH, 12, '#fff'); c.restore();
      let y = Y + P;
      title.forEach((t, k) => text(t, X + P, y + k * 25, 900, 22, '#232323'));
      text(ROLL, X + P, y + title.length * 25 + 6, 700, 15, '#6B6B6B');
      const mark = await svgImg(MARK);
      if (mark) c.drawImage(mark, X + CW - P - 44, y, 44, 44);
      y += HH + 14;
      box(X + P, y, IW, 80, 8, '#1B355E');
      text('Your type', X + P + 16, y + 16, 700, 13, '#A3D4F5');
      font(900, 30);
      text(fit(m.type[0], IW - 32), X + P + 16, y + 36, 900, 30, '#fff');
      y += 80;
      if (rows) {
        y += 14;
        const SW = (IW - 10) / 2;
        stats.forEach((s, i) => {
          const sx = X + P + (i % 2) * (SW + 10), sy = y + Math.floor(i / 2) * 86;
          box(sx, sy, SW, 76, 8, '#F0F7FF');
          font(900, 26); text(fit(s.n, SW - 24), sx + 12, sy + 12, 900, 26, '#3C9BFA');
          font(700, 12); wrap(s.l, SW - 24, 2).forEach((ln, k) => text(ln, sx + 12, sy + 44 + k * 15, 700, 12, '#6B6B6B'));
        });
        y += statsH;
      }
      if (partner) {
        y += 14;
        const lead = 'Co-star: ';
        font(400, 13); const lw = c.measureText(lead).width;
        text(lead, X + P, y + 2, 400, 13, '#6B6B6B');
        font(700, 13); text(fit(partner, IW - lw), X + P + lw, y + 2, 700, 13, '#232323');
      }
      return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('Could not make the image.'))), 'image/png'));
    }

    async _download(btn) {
      if (this._busy) return;
      this._busy = true;
      const label = btn ? btn.textContent : '';
      if (btn) btn.textContent = 'Saving…';
      try {
        const blob = await this.toPNG();
        const filename = 'tessr-wrap-up-' + this._m.year + '.png';
        // TESSR can call event.preventDefault() to save the image its own way.
        const ev = new CustomEvent('download', { detail: { blob, filename }, cancelable: true });
        if (this.dispatchEvent(ev)) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = filename; a.style.display = 'none';
          document.body.append(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 10000);
        }
      } catch (e) {
        this._emit('downloaderror', { message: String((e && e.message) || e) });
      } finally {
        this._busy = false;
        if (btn) btn.textContent = label;
      }
    }

    _s_none(m) {
      return h('div', { class: 'slide', style: { gap: '16px' } },
        (() => { const d = raw(ILLU_TIP, 'illo'); d.style.marginTop = '24px'; return d; })(),
        h('div', { style: { fontSize: '36px', lineHeight: '1.08', fontWeight: 900 } }, 'Not enough to wrap up… ', h('span', { class: 'or' }, 'yet'), '!'),
        h('div', { class: 'p18', style: { lineHeight: '1.45' } }, "Your story has just started, so how about we wrap one for you next year? We can't wait to share your " + (m.year + 1) + ' story.'),
        h('div', { class: 'fill' }),
        h('button', { class: 'wbtn pri front', type: 'button', style: { height: '48px', fontSize: '16px' }, onclick: () => this._emit('close') }, 'Back to TESSR')
      );
    }
  }

  customElements.define('tessr-wrapup', TessrWrapup);
  window.TessrWrapup = TessrWrapup;
})();
