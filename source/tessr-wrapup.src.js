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

  // Teo, the TESSR mascot: one picture per pose, as data: URIs (filled in by build.py from source/teo)
  const TEO = /*@TEO@*/{};

  const W = 884, H = 476;
  const ML = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MF = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DL = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const DF = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  // TESSR type. Reviewer and Planner have one fixed type.
  // Artist gets the type whose number is highest against its TYPICAL value (no comparison between members).
  // Each type: name, description, four-letter word, the traits behind the word.
  const TYPES = {
    finisher: ['The Torchbearer', 'You carry the light and keep the flame going, with great motivation, until every piece is complete.', 'Focused • Inspiring • Resilient • Enduring'],
    solver: ['The Wizard', 'You work through challenges until everything falls into place, using your skills and knowledge.', 'Calm • Adaptable • Solution-Oriented • Tenacious'],
    steady: ['The Guardian', "You're tireless and always present, keeping things flowing steadily and never giving up, whatever the setbacks.", 'Tireless • Reliable • Unwavering • Ever-Present'],
    eagle: ['The Seer', 'You see what others miss, bringing every piece into focus with your notes and sketches.', 'Visionary • Intuitive • Eagle-Eyed • Watchful'],
    conductor: ['The Knight', 'You never shy away from your assignments, carrying out every one with a diligence that everyone can rely on.', 'Balanced • Organised • Laser-Focused • Diligent']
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
  // Colours per slide: background, progress bars, and when they differ the X, its hover and the logo letters.
  const DARK = '#232323', PAPER = '#FDF8F4', WARM = '#C85F00';
  const LOOK = {
    cover: { bg: '#3C9BFA', chrome: DARK, x: '#fff', hover: WARM }, hero: { bg: '#F7941D', chrome: DARK, logo: '#fff' },
    points: { bg: PAPER, chrome: DARK, hover: WARM }, month: { bg: PAPER, chrome: DARK, hover: WARM },
    scene: { bg: '#3C9BFA', chrome: '#fff', hover: WARM }, projects: { bg: '#3C9BFA', chrome: '#fff', hover: WARM },
    people: { bg: '#FEECDC', chrome: DARK, hover: WARM }, receipts: { bg: DARK, chrome: '#fff' }, entities: { bg: DARK, chrome: '#fff' },
    weekday: { bg: PAPER, chrome: DARK, hover: WARM, logo: '#fff' }, cycle: { bg: '#FFFFFF', chrome: DARK, hover: WARM },
    tip: { bg: '#FEECDC', chrome: DARK, hover: WARM }, persona: { bg: '#1B355E', chrome: '#fff' },
    card: { bg: '#F7941D', chrome: DARK, hover: '#fff', logo: '#fff' }, none: { bg: PAPER, chrome: DARK, hover: WARM }
  };
  // Teo's pose for each TESSR type
  const POSE = { finisher: 'fist', solver: 'wizard', steady: 'capeLive', eagle: 'magnifyLive', conductor: 'shine' };
  // Rules a slide must pass to show. The template hides a slide with no data.
  const LIMIT = { tiles: 2, months: 3 };

  const LOGO = '/*@LOGO@*/'; // from app.tessr.us/img/logo.a5c841d5.svg (build.py adds the classes)

  const CSS = `
:host{--blue:#3C9BFA;--blue300:#D7EBFE;--orange:#F7941D;--orange300:#FEECDC;--green:#00A18D;--black:#232323;--navy:#1B355E;--paper:#FDF8F4;display:block;position:relative;width:${W}px;height:${H}px;max-width:100%;max-height:100%;font-family:Lato,ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased;outline:none}
:host([hidden]){display:none}
*{box-sizing:border-box}
h2,h3,p{margin:0;font:inherit}
.stage[hidden]{display:none}
.stage{position:absolute;left:50%;top:50%;width:${W}px;height:${H}px;transform:translate(-50%,-50%) scale(var(--s,1));transform-origin:center;border-radius:17px;overflow:hidden;background:var(--paper);color:var(--black);user-select:none;-webkit-user-select:none;touch-action:pan-y;font-size:18px;line-height:1.4}
button{font-family:inherit;cursor:pointer}
button:focus-visible{outline:3px solid #0B5CAD;outline-offset:2px}

/* Top: progress, logo, close */
.progress{position:absolute;top:12px;left:20px;right:54px;z-index:4;display:flex;gap:5px;color:var(--chrome)}
.progress button{flex:1 1 0;min-width:0;height:17px;position:relative;background:none;border:0;padding:0;color:inherit}
.progress button::before{content:"";position:absolute;left:0;right:0;top:6px;height:4px;border-radius:3px;background:currentColor;opacity:.3}
.progress button.on::before{opacity:1}
.x{position:absolute;top:7px;right:12px;z-index:4;width:34px;height:34px;padding:0;border:0;background:none;border-radius:50%;color:var(--chrome-x);display:grid;place-items:center}
.x:hover{color:var(--hover)}
:host([hide-close]) .x{display:none}
:host([hide-close]) .progress{right:20px}
.sound{position:absolute;top:7px;right:50px;z-index:4;width:34px;height:34px;padding:0;border:0;background:none;border-radius:50%;color:var(--chrome-x);display:grid;place-items:center}
.sound:hover{color:var(--hover)}
.sound[aria-pressed=false] .off,.sound[aria-pressed=true] .on{display:none}
.stage:has(.sound) .progress{right:92px}
:host([hide-close]) .sound{right:12px}
:host([hide-close]) .stage:has(.sound) .progress{right:54px}
.logo{position:absolute;top:34px;left:20px;z-index:4;height:20px;width:auto;color:var(--logo);pointer-events:none}
.logo .lg-face{fill:var(--lg-face)}
.logo .lg-mark{fill:var(--lg-mark)}

/* Buttons */
.pill{border:0;border-radius:999px;font-weight:700;font-size:20px;line-height:24px;padding:9px 25px;background:#F3F5F8;color:var(--blue);white-space:nowrap;transition:background .15s,color .15s}
.pill:hover{background:var(--orange300);color:var(--orange)}
.pill.pri{background:var(--blue);color:#fff}
.pill.pri:hover{background:var(--orange);color:#fff}
.next{width:40px;height:40px;padding:0;border-radius:50%;border:1px solid var(--blue);background:var(--blue);color:#fff;display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;margin:-12px 0 -10px 8px;position:relative;z-index:5;flex:none;transition:opacity .25s ease,background .15s,color .15s}
.next:hover{background:var(--orange);border-color:var(--orange);color:#fff}
.next.sec{background:#F3F5F8;border-color:#fff;color:var(--blue)}
.next.sec:hover{background:var(--orange300);color:var(--orange)}
.next.corner{position:absolute;right:22px;bottom:22px;margin:0}
.next.waiting{opacity:0;pointer-events:none;transition:none}
.keep{white-space:nowrap}

/* Slide */
.slide{position:absolute;inset:0;overflow:hidden;background:var(--bg);animation:fadein .3s ease-out both}
.slide::before{content:"";position:absolute;inset:0;z-index:1;pointer-events:none;opacity:.1;mix-blend-mode:multiply;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
.deco{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;animation:ring .7s ease-out both}
.teo{display:block;position:absolute;z-index:1;pointer-events:none}
.shade{position:absolute;border-radius:50%;background:rgba(35,35,35,.2);pointer-events:none}
.or{color:var(--orange);font-weight:700}
.twk{position:absolute;pointer-events:none;animation:twinkle 1.6s ease-in-out infinite}
.twk.burst{opacity:0;animation:spark .9s ease-out both}

/* Intro */
.s-cover{display:grid;grid-template-columns:40% 60%}
.pane{position:relative;overflow:hidden}
.s-cover .pa{background:var(--orange300);display:grid;place-items:center}
.s-cover .pb{background:var(--blue);color:#fff;display:flex;align-items:center;padding:0 14px 0 34px}
.jump{display:flex;flex-direction:column;align-items:center}
.jump .teo{position:relative;height:179px;transform-origin:50% 100%;animation:jump .75s ease-out both,hop 8s ease-in-out 9s infinite}
.jump .floor{width:184px;height:18px;margin:-9px 6px 0 0;border-radius:50%;background:rgba(35,35,35,.2);animation:floor .75s ease-out both,hopfloor 8s ease-in-out 9s infinite}
.words{position:relative;z-index:2}
.words>*{animation:fadein .6s ease-out .8s both}
.words p{margin-bottom:24px;overflow-wrap:anywhere}
.words h2{font-weight:900;font-size:60px;line-height:1;text-transform:uppercase;white-space:nowrap;margin-bottom:22px}

/* Hero number */
.htxt{position:absolute;left:58px;top:0;bottom:0;z-index:2;display:flex;flex-direction:column;justify-content:center;align-items:flex-start}
.htxt>div{position:relative;top:-20px}
.htxt .k{font-size:22px;line-height:1.8;margin-bottom:4px;animation:fadein .5s ease-out .2s both}
.htxt .n{font-weight:900;line-height:.95;letter-spacing:-.04em;white-space:nowrap;transform-origin:30% 50%;animation:reveal .55s cubic-bezier(.3,1.5,.5,1) 1.2s both}
.htxt .n.run{animation:none}
.htxt .u{font-size:30px;line-height:1.3;white-space:nowrap;animation:fadein .5s ease-out .2s both}
.htxt .s{position:absolute;left:0;bottom:28px;font-size:16px;line-height:1.45;white-space:nowrap;animation:fadein .7s ease-out 1.75s both}
.s-hero .deco{animation:fadein .55s ease-out 1.75s both}
.s-hero .teo{height:334px;top:68px;right:40px;transform-origin:50% 100%;animation:popin .55s cubic-bezier(.3,1.5,.5,1) 1.75s both}
.s-hero .teo.wheel{height:auto;width:440px;top:74px;right:0}
.fw{position:absolute;pointer-events:none;opacity:0;stroke-linecap:round}
.fw line{stroke-dasharray:1 2}
.fw.intro{left:57px;top:96px;width:250px;height:250px;animation:fwfade .9s ease-out .6s both}
.fw.intro line{animation:fwshoot .8s cubic-bezier(.15,.7,.3,1) .6s both}
.fw.loop{left:300px;top:-5px;width:260px;height:260px;animation:fwturn 2.4s ease-out 2.1s infinite both}
.fw.loop line{animation:fwturnline 2.4s cubic-bezier(.15,.7,.3,1) 2.1s infinite both}

/* Bar charts by month */
.chead{position:absolute;left:20px;right:20px;top:80px;z-index:3;text-align:center}
.line1{display:flex;justify-content:center;align-items:last baseline;gap:14px;white-space:nowrap;font-size:22px;line-height:1;color:#162238}
.line1>span{animation:fadein .5s ease-out .2s both}
.pop{position:relative;display:inline-block;font-weight:900;color:var(--orange)}
.pop>b{display:inline-block;font-weight:900;line-height:1;animation:reveal .55s cubic-bezier(.3,1.5,.5,1) 1.7s both}
.line1 .pop{letter-spacing:-.03em;animation:none}
.sub16{font-size:16px;line-height:1.4;color:#64748B}
.chead .sub16{margin-top:16px;animation:fadein .5s ease-out 2.6s both}
.chead.month{top:86px}
.chead.month .pop{font-size:65px;line-height:1}
.chead.month .rest{font-size:22px;line-height:1.3;margin-top:4px;color:var(--black);animation:fadein .5s ease-out 1s both}
.chead.month .sub16{margin-top:10px}
.cbars{position:absolute;left:58px;right:58px;bottom:24px;height:205px;display:flex;align-items:flex-end;z-index:2}
.cc{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center}
.cc i{display:block;width:30px;min-height:2px;border-radius:6px 6px 0 0;background:#B5D8FD;transform-origin:bottom;animation:grow .4s ease-out both}
.cc span{align-self:stretch;text-align:center;border-top:1px solid #E0E0E0;padding-top:4px;font-size:12px;line-height:1.4;color:#94A3B8}
.cc.hl i{background:var(--orange)}
.cc.hl span{color:var(--orange);font-weight:700}

/* Top score and projects: Teo throws the star */
.thrower{position:absolute;left:101px;top:132px;width:316px;height:222px;z-index:3;animation:fadein .25s ease-out both}
.thrower .teo{width:316px;height:auto}
.star{position:absolute;left:219px;top:1px;width:59px;height:59px;overflow:visible;z-index:4;animation:starin .25s cubic-bezier(.3,1.5,.5,1) .2s both,throw 1.6s linear .67s forwards,nudge 1.6s ease-in-out .67s,staridle 1.8s ease-in-out 2.27s infinite}
.score{position:absolute;left:450px;top:90px;z-index:3;color:#fff;width:400px}
.score .k{line-height:32px;animation:fadein .5s ease-out .1s both}
.score .n{display:inline-block;margin:-14px 0 0 -4px;font-weight:900;line-height:143px;height:143px;color:var(--orange);white-space:nowrap;animation:numin .45s cubic-bezier(.3,1.5,.5,1) 1.5s both}
.score .u{font-size:40px;font-weight:700;line-height:1.3;margin:-6px 0 8px;white-space:nowrap;animation:fadein .35s ease-out 1.8s both}
.score .s{font-size:22px;line-height:1.5;max-width:380px;animation:fadein .35s ease-out 2.1s both}
.score .s small{display:block;font-size:16px;line-height:32px;margin-top:2px}
.flash{position:absolute;left:calc(427px + var(--dx,0px));top:48px;width:280px;height:280px;border-radius:50%;background:radial-gradient(closest-side,rgba(255,255,255,.95),rgba(255,229,138,.6) 45%,rgba(255,229,138,0) 100%);opacity:0;z-index:5;pointer-events:none;animation:softflash .5s ease-out 1.35s both}
.spk{position:absolute;opacity:0;z-index:3;pointer-events:none;animation:spk 1.6s ease-in-out infinite}

/* Podium */
.ptop{position:absolute;top:66px;left:20px;right:20px;text-align:center;z-index:2}
.ptop h2{font-weight:900;font-size:28px;line-height:1.25;animation:up .45s ease-out both}
.ptop .sub16{margin-top:10px;color:#5B6472;animation:fadein .6s ease-in 1.8s both}
.pods{position:absolute;left:128px;right:128px;bottom:0;height:247px;display:flex;justify-content:center;align-items:flex-end;gap:12px;z-index:2}
.pd{position:relative;flex:0 0 201px;display:flex;flex-direction:column;align-items:center;padding-top:14px;border-radius:14px 14px 0 0;animation:podium .55s ease-out both}
.pd b{font-weight:900;font-size:32px;line-height:1.2}
.pd small{font-size:13px;line-height:1.3;margin-top:6px;padding:0 8px;text-align:center}
.pd.p1{height:227px;background:var(--orange);animation-delay:.5s}
.pd.p2{height:153px;background:var(--blue);color:#fff;animation-delay:.85s}
.pd.p3{height:109px;background:var(--black);color:#fff;animation-delay:1.2s}
.pd .nm{position:absolute;left:-4px;right:-4px;bottom:calc(100% + 14px);text-align:center;font-size:14px;line-height:1.3;color:var(--black);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pd .av{position:absolute;left:50%;margin-left:-23px;bottom:calc(100% + 40px)}
.pd.p1::after{content:"";position:absolute;width:56px;height:45px;top:-11px;right:-15px;transform:rotate(40deg);background:url("data:image/svg+xml,%3Csvg%20xmlns%3D'http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg'%20viewBox%3D'0%200%2052%2042'%3E%3Cpath%20d%3D'M6%2034%203%2010l13%2010L26%204l10%2016%2013-10-3%2024Z'%20fill%3D'%23FFD13E'%20stroke%3D'%23162238'%20stroke-width%3D'2.5'%20stroke-linejoin%3D'round'%2F%3E%3C%2Fsvg%3E") center/contain no-repeat;animation:crown .6s ease-out 1.1s both}
.av{width:46px;height:46px;border-radius:8px;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:15px;line-height:1;font-weight:700;flex:none}
.av img{width:100%;height:100%;object-fit:cover;display:block}
.confetti{position:absolute;left:442px;top:476px;width:0;height:0;pointer-events:none}
.confetti i{position:absolute;left:-4px;top:-6px;width:8px;height:13px;border-radius:2px;opacity:0;animation:confetti 5.2s linear infinite both}
.confetti i:nth-child(3n){border-radius:50%;width:9px;height:9px}
.confetti i:nth-child(4n){width:4px;height:16px}

/* Tiles */
.mhead{position:absolute;left:20px;right:20px;top:92px;text-align:center;font-size:25px;line-height:1.25;color:#fff;z-index:2;animation:up .45s ease-out both}
.tgrid{position:absolute;left:80px;right:80px;top:152px;bottom:56px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;z-index:2}
.tile{border-radius:8px;padding:14px 20px;display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto;align-content:space-between;column-gap:10px;line-height:1.4}
.tile .l{grid-column:1/3}
.tile strong{font-weight:900;font-size:48px;line-height:1;align-self:baseline;font-variant-numeric:tabular-nums}
.tile .w{justify-self:end;align-self:baseline;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tile:nth-child(1){background:var(--orange)}
.tile:nth-child(2){background:var(--blue);color:#fff}
.tile:nth-child(3){background:var(--orange300)}
.tile:nth-child(4){background:var(--green);color:#fff}
.row3 .mhead{top:118px}
.row3 .tgrid{top:177px;bottom:auto;height:180px;display:flex;justify-content:center}
.row3 .tile{flex:0 0 232px;display:flex;flex-direction:column;justify-content:center;gap:22px}
.row3 .tile strong,.row3 .tile .w{align-self:flex-end}

/* Weekday */
.s-weekday{display:grid;grid-template-columns:55% 45%}
.s-weekday .pa{background:var(--blue);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:36px 32px 42px;font-size:25px;line-height:1.35}
.s-weekday .pa>p{position:relative;z-index:2}
.wday{font-weight:900;font-size:60px;line-height:1.15;color:var(--orange);animation:fadein .5s ease-out .4s both}
.wl{animation:fadein .5s ease-out .4s both}
.wpct{font-weight:900;color:var(--orange);font-size:70px;line-height:1.05;animation:fadein .5s ease-out 1s both}
.wpct small{font-size:30px;font-weight:700}
.wr{max-width:300px;text-wrap:balance;animation:fadein .5s ease-out 1s both}
.ringa,.ringb{position:absolute;border-radius:50%;pointer-events:none}
.ringa{width:150px;height:150px;right:-75px;top:-75px;border:3px solid var(--orange)}
.ringb{width:230px;height:230px;left:-115px;bottom:-115px;border:28px solid var(--orange300)}
.s-weekday .pb{display:flex;align-items:center;padding:0 24px}
.vbars{position:relative;top:36px;width:100%;height:310px;display:flex;align-items:flex-end;gap:10px}
.vb{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:9px}
.vb i{position:relative;display:block;width:100%;background:#B5D8FD;border-radius:7px 7px 3px 3px;font-style:normal;animation:barup .5s ease-out both}
.vb.hl i{background:var(--orange);animation-duration:.6s}
.vb em{position:absolute;left:-8px;right:-8px;bottom:100%;margin-bottom:6px;text-align:center;font-style:normal;font-size:14px;line-height:1.3;color:#6B7280;white-space:nowrap}

/* Cycle time */
.s-cycle{background:#fff}
.s-cycle .teo{width:351px;height:auto;left:75px;top:106px}
.days{position:absolute;left:402px;right:50px;top:0;bottom:0;padding:20px 24px 0;z-index:2;color:#1B335C;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.days .k{font-size:22px;line-height:1.35;max-width:360px;text-wrap:balance;animation:fadein .4s ease-out .1s both}
.days .n{font-size:100px;font-weight:900;line-height:1.1;font-variant-numeric:tabular-nums;animation:fadein .4s ease-out .4s both}
.days .u{font-size:30px;font-weight:900;line-height:1.1;animation:fadein .4s ease-out .8s both}
.days .f{font-size:20px;line-height:1.5;margin-top:28px;animation:fadein .5s ease-out 1.8s both}
.days .f b{display:block;font-size:32px;font-weight:900;font-variant-numeric:tabular-nums}

/* Tip */
.s-tip .teo{left:33px;top:137px;width:333px;height:auto;animation:popin .6s ease-out .2s both}
.s-tip .shade{left:131px;top:305px;width:167px;height:15px;animation:fadein .6s ease-out .2s both}
.tcard{position:absolute;left:382px;width:380px;top:0;bottom:0;z-index:2;display:flex;flex-direction:column;justify-content:center}
.tcard h2{position:relative;font-weight:900;font-size:40px;line-height:1.1;animation:up .45s ease-out .4s both}
.bulb{position:absolute;left:326px;top:-44px;width:84px;height:84px;transform:rotate(30deg)}
.bulb svg{display:block;width:100%;height:100%;overflow:visible}
.ray{animation:ray 3.2s ease-out infinite both}
.tipbox{margin-top:12px;padding:12px 14px;border-radius:10px;background:#fff;animation:up .45s ease-out .7s both}
.tipbox h3{font-weight:900;font-size:18px;line-height:1.3;color:#162238;margin-bottom:4px}
.tipbox p{font-size:16px;line-height:1.45;color:#4B5563}

/* TESSR type */
.s-persona{color:#fff}
.s-persona .teo{animation:withname .45s ease-out .5s both}
.s-persona .teo.conductor{animation:withname .45s ease-out .5s both,float 2.8s ease-in-out 1s infinite}
.s-persona .shade{left:142px;top:322px;width:176px;height:17px;background:rgba(0,0,0,.3);animation:withname .45s ease-out .5s both}
.t-finisher{left:153px;top:176px;width:154px;height:154px}
.t-eagle{left:118px;top:168px;width:239px;height:172px}
.t-solver{left:42px;top:111px;width:305px;height:218px}
.t-steady{left:-5px;top:163px;width:320px;height:177px}
.t-conductor{left:57px;top:104px;width:348px;height:297px}
.who{position:absolute;left:389px;right:44px;top:20px;bottom:0;z-index:2;display:flex;flex-direction:column;justify-content:center;align-items:flex-start}
.who .k{font-size:21px;animation:up .45s ease-out both}
.who h2{font-weight:900;font-size:65px;line-height:1.02;letter-spacing:-.02em;margin:5px 0 12px;color:var(--orange);animation:up .45s ease-out .5s both}
.who .d{font-size:19px;line-height:1.45;max-width:430px;animation:up .45s ease-out .9s both}
.who .t{margin-top:10px;border:2px solid var(--orange);border-radius:999px;padding:8px 18px;font-size:16px;line-height:1.3;font-weight:700;color:var(--orange);white-space:nowrap;animation:fadein .4s ease-out 1.3s both}
.who .t em{font-style:normal;font-weight:900;color:#fff}
.who .t i{font-style:normal;font-size:11px;vertical-align:2px;margin:0 3px}

/* Summary card */
.scard{position:absolute;left:67px;top:83px;width:750px;height:350px;z-index:2;background:var(--paper);border-radius:22px;padding:0 20px 0 24px;display:grid;grid-template-columns:324px 1fr;column-gap:12px;align-items:center;animation:up .45s ease-out both}
.scard h2{line-height:1.2}
.scard h2 span{display:block}
.scard .a{font-weight:900;font-size:32px;animation:fadein .4s ease-out .4s both}
.scard h2 .b{font-weight:900;font-size:32px;color:var(--orange);line-height:1.2;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;animation:fadein .4s ease-out .8s both}
.scard .c{font-size:20px;line-height:1.4;margin-top:2px;animation:fadein .4s ease-out 1.2s both}
.scard .r{font-size:20px;line-height:1.4;animation:fadein .4s ease-out 1.6s both}
.costar small{display:block;font-size:12px;color:#6B7280}
.btnrow{display:flex;margin-top:20px;animation:fadein .4s ease-out 4.7s both}
.btnrow .pill{font-weight:400}
.sgrid{display:grid;grid-template-columns:180px 180px;grid-auto-rows:147px;gap:10px;justify-content:end}
.sgrid.co{grid-auto-rows:116px}
.st{border-radius:14px;background:var(--orange300);padding:0 6px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;animation:up .4s ease-out 2.4s both}
.st:nth-child(2){animation-delay:2.8s}.st:nth-child(3){animation-delay:3.2s}.st:nth-child(4){animation-delay:3.6s}
.st b{font-weight:900;font-size:40px;line-height:1;color:var(--orange);font-variant-numeric:tabular-nums}
.st span{font-size:16px;line-height:1.2;color:#6B6B6B}
.st.wide{grid-column:1/-1}
.costar{grid-column:1/-1;height:60px;align-self:start;display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:12px;background:var(--orange300);line-height:1.25;animation:up .4s ease-out 4s both}
.sgrid.co{grid-template-rows:repeat(var(--rows),116px) 60px}
.costar .av{width:42px;height:42px}
.costar>span{min-width:0}
.costar b{display:block;font-size:16px;color:var(--orange);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

/* No wrap-up */
.s-none .teo{height:170px;left:109px;top:153px;animation:popin .4s cubic-bezier(.3,1.5,.5,1) both}
.nw{position:absolute;left:389px;width:400px;top:0;bottom:0;z-index:2;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:14px}
.nw>*{animation:up .45s ease-out both}
.nw h2{font-weight:900;font-size:37px;line-height:1.1}
.nw h2 .or{font-weight:900}
.nw .pill{font-size:16px;padding:9px 20px}

@keyframes fadein{from{opacity:0}}
@keyframes up{from{opacity:0;transform:translateY(14px)}}
@keyframes ring{from{opacity:0;transform:scale(1.06)}}
@keyframes popin{from{opacity:0;transform:scale(.7)}}
@keyframes grow{from{transform:scaleY(0)}}
@keyframes barup{from{height:0;opacity:0}20%{opacity:1}}
@keyframes podium{from{transform:translateY(100%);opacity:0}30%{opacity:1}}
@keyframes crown{from{opacity:0;transform:translateY(-10px) rotate(40deg)}}
@keyframes reveal{from{opacity:0;transform:scale(.5)}}
@keyframes numin{from{opacity:0;transform:scale(.3)}}
@keyframes withname{from{opacity:0;transform:translateY(14px)}}
@keyframes float{0%,100%{translate:0 0}50%{translate:0 -10px}}
@keyframes twinkle{0%,100%{transform:scale(.35);opacity:.2}50%{transform:scale(1);opacity:1}}
@keyframes spark{0%{transform:scale(.2);opacity:0}45%{transform:scale(1.3) rotate(45deg);opacity:1}100%{transform:scale(.4) rotate(90deg);opacity:0}}
@keyframes spk{0%,100%{opacity:0;transform:scale(.3)}50%{opacity:1;transform:scale(1) rotate(45deg)}}
@keyframes softflash{0%{opacity:0;transform:scale(.4)}30%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.35)}}
@keyframes ray{0%{opacity:0}8%,60%{opacity:1}72%,100%{opacity:0}}
@keyframes beat{0%,100%{scale:1}50%{scale:1.25}}
@keyframes jump{0%{opacity:0;transform:translateY(-150px)}15%{opacity:1}45%{transform:translateY(0) scale(1.08,.9)}65%{transform:translateY(-30px) scale(.97,1.04)}85%{transform:translateY(0) scale(1.03,.97)}100%{transform:none}}
@keyframes floor{0%{opacity:0;transform:scale(.3)}45%{opacity:1;transform:scale(1.08)}65%{transform:scale(.82)}85%,100%{transform:scale(1)}}
@keyframes hop{0%,21%,100%{transform:none}2%,10%,18%{transform:translateY(0) scale(1.06,.92)}6%{transform:translateY(-30px) scale(.96,1.05)}14%{transform:translateY(-24px) scale(.97,1.04)}}
@keyframes hopfloor{0%,21%,100%{transform:scale(1)}2%,10%,18%{transform:scale(1.07)}6%{transform:scale(.8)}14%{transform:scale(.84)}}
@keyframes fwfade{0%{opacity:0;transform:scale(.3)}15%,65%{opacity:1}100%{opacity:0;transform:scale(1.08)}}
@keyframes fwshoot{0%{stroke-dashoffset:1}55%{stroke-dashoffset:0}100%{stroke-dashoffset:-1}}
@keyframes fwturn{0%{opacity:0;transform:scale(.4)}8%,20%{opacity:1}30%,100%{opacity:0;transform:scale(1.08)}}
@keyframes fwturnline{0%{stroke-dashoffset:1}14%{stroke-dashoffset:0}30%,100%{stroke-dashoffset:-1}}
@keyframes starin{from{opacity:0;transform:scale(.2)}}
@keyframes staridle{0%,100%{transform:rotate(0) scale(1)}30%{transform:rotate(-12deg) scale(1.14)}65%{transform:rotate(10deg) scale(1.04)}}
/* The star flies to the number, grows over it, then comes back. --dx moves the landing point to the middle of the number. */
@keyframes nudge{0%,100%{translate:0 0}32%,62%{translate:var(--dx,0px) -8px}}
@keyframes throw{0%{transform:none}8%{transform:translate(30px,-19px) rotate(32deg) scale(1.03)}16%{transform:translate(103px,-32px) rotate(108deg) scale(1.1)}24%{transform:translate(182px,-1px) rotate(184deg) scale(1.17)}32%{transform:translate(217px,26px) rotate(216deg) scale(1.2)}46%{opacity:1;transform:translate(217px,26px) rotate(288deg) scale(3.6)}52%{opacity:.9;transform:translate(217px,26px) rotate(288deg) scale(3.6)}62%{opacity:1;transform:translate(217px,26px) rotate(360deg) scale(1.2)}72%{transform:translate(182px,-1px) rotate(418deg) scale(1.17)}81%{transform:translate(110px,-32px) rotate(540deg) scale(1.1)}90%{transform:translate(36px,-20px) rotate(662deg) scale(1.03)}100%{transform:rotate(720deg)}}
@keyframes confetti{0%{opacity:0;transform:translate(var(--sx),0) scale(.5);animation-timing-function:cubic-bezier(.1,.75,.35,1)}2.7%{opacity:1}25.3%{opacity:1;transform:translate(var(--x),var(--y)) rotate(var(--r)) rotateX(var(--f));animation-timing-function:cubic-bezier(.45,0,.8,.7)}50.6%{opacity:1}61.5%,100%{opacity:0;transform:translate(calc(var(--x)*1.08),calc(var(--y) + 210px)) rotate(calc(var(--r)*1.9)) rotateX(calc(var(--f)*2.2))}}
@media (prefers-reduced-motion:no-preference){.next:not(.waiting){animation:beat 1.4s ease-in-out 3.5s infinite}}
@media (prefers-reduced-motion:reduce){.slide,.slide *,.slide *::before,.slide *::after{animation:none!important}}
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

  const THANKS = ['Thank you', (year) => 'for sharing your ' + year + ' with us']; // the name goes between the two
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
  const ICON_X = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
  const ICON_NEXT = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
  const BULB = '<svg viewBox="0 0 24 24" fill="none" stroke="#F7941D" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
    + ['M3 16L5.5 14.5', 'M0 8.5H3', 'M3.5 -.5L5.6 1.6', 'M12 -4V-1', 'M20.5 -.5L18.4 1.6', 'M24 8.5H21', 'M21 16L18.5 14.5'].map((d, k) => '<path class="ray" style="animation-delay:' + (1 + k * 0.22).toFixed(2) + 's" d="' + d + '"/>').join('')
    + '<path fill="#FFD13E" d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1.1 2.2h5c.1-1 .5-1.7 1.1-2.2A6 6 0 0 0 12 3z"/><path d="M9.5 18.5h5M10.5 21h3"/></svg>';
  const STAR = '<svg class="star" viewBox="402 -2 136 136" aria-hidden="true"><path fill="#FFBE57" transform="rotate(-31 470 68)" d="M508.33 3.94545L503.95 44.6354C503.83 45.8154 504.31 47.0054 505.19 47.7754L536.22 74.4254C538.47 76.3754 537.52 80.1154 534.62 80.7654L494.58 89.2354C493.4 89.4754 492.45 90.3054 491.97 91.4254L476.22 129.205C475.09 131.985 471.25 132.225 469.76 129.615L449.39 94.1454C448.8 93.1354 447.73 92.4254 446.55 92.3654L405.74 89.0454C402.72 88.8054 401.36 85.1954 403.37 83.0054L430.79 52.6254C431.62 51.7354 431.92 50.5554 431.62 49.3654L422.2 9.50538C421.49 6.54538 424.45 4.11536 427.17 5.35536L464.54 22.0554C465.67 22.5854 466.91 22.4654 467.92 21.8754L502.86 0.555433C505.41 -1.04457 508.66 1.02542 508.37 4.04542V3.92543H508.31L508.33 3.94545Z"/></svg>';

  // Shapes behind the slides
  const ring = (x, y, r, color, w) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="' + (w || 32) + '"/>';
  const svgEl = (html) => { const t = document.createElement('template'); t.innerHTML = html; return t.content.firstChild; };
  const deco = (box, shapes, stretch) => svgEl('<svg class="deco" viewBox="' + box + '"' + (stretch ? ' preserveAspectRatio="none"' : '') + ' aria-hidden="true">' + shapes + '</svg>');
  const LINES = (color) => ring(104, -65, 156, color, 3) + ring(58, -33, 154, color, 3);
  const CORNERS = () => deco('0 0 1040 560', ring(1138, -80, 271, '#F7941D') + ring(-4, -80, 271, '#3C9BFA'), true);
  function sparkle(cls, left, top, size, color, delay) {
    const s = svgEl('<svg viewBox="-10 -10 20 20" aria-hidden="true"><path d="M0 -10Q1.8 -1.8 10 0Q1.8 1.8 0 10Q-1.8 1.8 -10 0Q-1.8 -1.8 0 -10Z"/></svg>');
    s.setAttribute('class', cls);
    Object.assign(s.style, { left, top, width: size + 'px', height: size + 'px', fill: color, animationDelay: delay.toFixed(2) + 's' });
    return s;
  }
  function firework(cls) {
    const colors = ['#FFFFFF', '#FFE58A', '#D7EBFE'];
    let lines = '';
    for (let i = 0; i < 36; i++) {
      const a = Math.PI * 2 * i / 36, long = i % 2 === 0, p = (r) => [(Math.cos(a) * r).toFixed(1), (Math.sin(a) * r).toFixed(1)];
      const [x1, y1] = p(long ? 70 : 50), [x2, y2] = p(long ? 200 : 135);
      lines += '<line pathLength="1" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + colors[i % 3] + '" stroke-width="' + (long ? 4 : 3) + '"/>';
    }
    return svgEl('<svg class="' + cls + '" viewBox="-210 -210 420 420" aria-hidden="true">' + lines + '</svg>');
  }
  // Confetti from the bottom edge: both corners and the middle.
  function confetti() {
    const colors = ['#F7941D', '#3C9BFA', '#FFD13E', '#162238', '#FF6B6B'];
    return h('div', { class: 'confetti', 'aria-hidden': 'true' }, Array.from({ length: 96 }, (_, i) => {
      const from = [-1, 0, 1][i % 3], side = i % 2 ? 1 : -1, e = h('i');
      const v = { '--sx': from * 400 + 'px', '--x': (from ? from * (330 - (i * 37) % 390) : side * (20 + (i * 53) % 270)) + 'px', '--y': -(150 + (i * 29) % 160) + 'px', '--r': side * (240 + (i * 71) % 480) + 'deg', '--f': 360 + (i * 97) % 900 + 'deg', background: colors[i % 5], 'animation-delay': (1.05 + (i % 8) * 0.045).toFixed(3) + 's' };
      for (const k in v) e.style.setProperty(k, v[k]);
      return e;
    }));
  }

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
    // The studio's own name for the process level, used as sent (no plural added).
    const lv2 = m.entities.find((e) => e.level === 2 && e.name.trim());
    m.processName = lv2 ? lv2.name.trim().toLowerCase() : '';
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
      m.typeKey = typeKey(story, d);
      m.type = TYPES[m.typeKey];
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

/*@SOUND@*/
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
      this._sound = makeSound(this._stage, () => this.isConnected && this.getClientRects().length > 0);
      let shown = false; // the popup can hide and show the same element
      this._ro = new ResizeObserver(() => {
        this._fit();
        const now = this.clientWidth > 0 && this.clientHeight > 0;
        if (now === shown) return;
        shown = now;
        if (now) this._sound.enter(this._m.order[this._i]); else this._sound.leave();
      });
      let sx = null, sy = null;
      this._stage.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
      this._stage.addEventListener('pointerup', (e) => {
        if (sx == null) return;
        const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) dx < 0 ? this.next() : this.prev();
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
      this._sound.connect();
      this._ro.observe(this);
      this._render();
      if (document.fonts) document.fonts.ready.then(() => this._place());
    }
    disconnectedCallback() {
      window.removeEventListener('keydown', this._onKey);
      this._sound.disconnect();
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

    _emit(name, detail) {
      if (name === 'close') this._sound.leave();
      this.dispatchEvent(new CustomEvent(name, { detail }));
    }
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
      this._run = (this._run || 0) + 1; // stops the timers of the slide before
      if (!m.order.length) { this._stage.replaceChildren(); this._stage.hidden = true; this._sound.leave(); return; }
      this._stage.hidden = false;
      const i = Math.min(this._i, m.order.length - 1);
      this._i = i;
      const kind = m.order[i];
      const look = LOOK[kind === 'month' && m.story === 'artist' ? 'people' : kind]; // the podium slides share one background
      const st = this._stage;
      const vars = { '--bg': look.bg, '--chrome': look.chrome, '--chrome-x': look.x || look.chrome, '--hover': look.hover || '#F7941D', '--logo': look.logo || look.chrome, '--lg-mark': look.bg === '#F7941D' ? '#fff' : '#f7991c', '--lg-face': look.bg === '#F7941D' ? '#F7941D' : '#fff' };
      for (const k in vars) st.style.setProperty(k, vars[k]);
      // Keyboard users keep their place: the new Next button takes the focus of the old one.
      const had = this.shadowRoot.activeElement;
      const onNext = !!had && had.hasAttribute('data-next'), onSeg = had && had.parentNode && had.parentNode.className === 'progress';

      this._next = null;
      this._counts = [];
      const slide = this['_s_' + kind](m);
      slide.classList.add('slide', 's-' + kind);
      slide.setAttribute('aria-live', 'polite');
      const x = h('button', { class: 'x', type: 'button', 'aria-label': 'Close', onclick: () => this._emit('close') });
      x.innerHTML = ICON_X;
      const segs = m.order.length > 1 ? h('div', { class: 'progress', role: 'group', 'aria-label': 'Wrap-up progress' },
        m.order.map((_, n) => h('button', { type: 'button', class: n <= i ? 'on' : null, 'aria-current': n === i ? 'step' : null, 'aria-label': 'Go to slide ' + (n + 1), onclick: () => this.goTo(n) }))) : null;
      st.replaceChildren(...[slide, raw(LOGO).firstChild, segs, kind === 'none' ? null : this._sound.button(), x].filter(Boolean));
      this._fit();
      this._place();
      this._play(slide);
      this._sound.enter(kind);
      if (onSeg && segs) segs.children[i].focus();
      else if (onNext) { const f = st.querySelector('[data-next]') || x; f.focus(); }
      this._emit('slidechange', { index: i, kind, total: m.order.length });
    }

    // Fits what depends on the width of the text: the name on the card, and where the star lands.
    _place() {
      const name = this._stage.querySelector('.scard .b');
      if (name) {
        // A long name goes to a second line. It gets smaller only when two lines are not enough.
        let size = 32;
        do name.style.fontSize = size + 'px'; while (name.scrollHeight > name.clientHeight + 1 && --size >= 20);
      }
      const n = this._stage.querySelector('.score .n');
      if (n) this._stage.querySelector('.slide').style.setProperty('--dx', (446 + n.offsetWidth / 2 - 567) + 'px');
    }

    // Plays the slide: numbers count up, and the Next arrow comes in when everything has finished.
    _play(slide) {
      const run = this._run, live = () => run === this._run;
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      let last = 0;
      if (!still) for (const c of this._counts) {
        last = Math.max(last, c.delay + c.ms);
        const t0 = performance.now() + c.delay;
        c.el.textContent = '0';
        const tick = () => {
          if (!live()) return;
          const k = Math.min(Math.max((performance.now() - t0) / c.ms, 0), 1);
          c.el.textContent = fmt(c.n * (1 - Math.pow(1 - k, 3)));
          if (k < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        setTimeout(() => { if (live()) c.el.textContent = fmt(c.n); }, c.delay + c.ms + 200); // also when the tab is in the background
      }
      const next = this._next;
      if (!next || still || !slide.getAnimations) return;
      next.classList.add('waiting');
      const show = () => next.classList.remove('waiting');
      const once = slide.getAnimations({ subtree: true }).filter((a) => a.effect.getComputedTiming().iterations !== Infinity);
      // One speed for everything, so the order stays. The star throw keeps its own speed to match Teo's hand.
      const speed = slide.querySelector('.thrower') ? 1 : 1.3;
      once.forEach((a) => { a.playbackRate = speed; });
      Promise.all(once.map((a) => a.finished.catch(() => {})).concat(new Promise((r) => setTimeout(r, last)))).then(show);
      setTimeout(show, 6000);
    }

    // ---------- parts ----------
    _nextBtn(cls) {
      const b = h('button', { class: 'next' + (cls ? ' ' + cls : ''), type: 'button', 'aria-label': 'Next', 'data-next': '', onclick: () => this.next() });
      b.innerHTML = ICON_NEXT;
      this._next = b;
      return b;
    }
    // A sentence with the Next arrow after its last word. The arrow never goes to a new line alone.
    _say(parts, cls) {
      const list = [].concat(parts), end = String(list.pop()), cut = end.lastIndexOf(' ') + 1;
      return [...list, end.slice(0, cut), h('span', { class: 'keep' }, end.slice(cut), this._nextBtn(cls))];
    }
    // A number that counts up from 0. Times are in milliseconds.
    _count(tag, cls, n, delay, ms) {
      const el = h(tag, { class: cls }, fmt(n));
      this._counts.push({ el, n, delay, ms });
      return el;
    }
    _teo(pose, cls) {
      // The time at the end restarts the picture's own animation with the slide.
      return h('img', { class: 'teo' + (cls ? ' ' + cls : ''), src: TEO[pose] + (TEO[pose].startsWith('data:image/svg') ? '#' + Date.now() : ''), alt: '', draggable: 'false' });
    }
    _avatar(p) {
      const c = p.color && typeof p.color === 'object' ? p.color : {};
      const okHex = (v, d) => (/^#[0-9a-f]{3,8}$/i.test(str(v)) ? v : d);
      const box = h('div', { class: 'av', 'aria-hidden': 'true', style: { background: okHex(c.bgColor, '#fff'), color: okHex(c.textColor, '#3C9BFA') } });
      const initial = str(p.initial).slice(0, 3) || str(p.display_name).slice(0, 1).toUpperCase();
      const src = this._img(p.profile_image);
      if (src) {
        const img = h('img', { src, alt: '' });
        img.addEventListener('error', () => img.replaceWith(document.createTextNode(initial)));
        box.append(img);
      } else box.append(initial);
      return box;
    }
    _monthBars(vals, on) {
      const mx = Math.max(1, ...vals);
      return h('div', { class: 'cbars', role: 'img', 'aria-label': vals.map((v, k) => ML[k] + ' ' + fmt(v)).join(', ') },
        vals.map((v, k) => h('div', { class: on(v, k) ? 'cc hl' : 'cc' },
          h('i', { style: { height: (v / mx * 82) + '%', animationDelay: (on(v, k) ? 0.65 : 0.05 + k * 0.04) + 's' } }),
          h('span', null, ML[k][0])
        )));
    }
    // A big orange word or number with sparks behind it and small sparkles around it.
    _pop(text, size, small) {
      const at = (x, y, s, c, delay, burst) => sparkle('twk' + (burst ? ' burst' : ''), 'calc(' + x + ' - ' + s / 2 + 'px)', 'calc(50% + ' + (y - s / 2) + 'px)', s, c, delay);
      const [O, B, Y] = ['#F7941D', '#3C9BFA', '#FFD13E'];
      const t = 1.45 - (small ? 0 : 0.55);
      const burst = [[0, -4, 62, O], [46, -30, 38, Y], [-48, -24, 40, B], [40, 22, 28, Y], [-40, 22, 26, O]]
        .map(([x, y, s, c], k) => at('50% + ' + x + 'px', y, s, c, t + (small ? 0 : k * 0.1), true));
      const around = small ? [['0% - 32px', -18, 18, O], ['0% - 48px', 14, 12, B], ['0% - 24px', 30, 10, Y], ['100% + 14px', -22, 18, Y], ['100% + 40px', 8, 12, O], ['100% + 16px', 28, 10, B]]
        : [['0% - 22px', -24, 22, O], ['8%', -66, 14, B], ['50%', -62, 16, Y], ['100% + 22px', -40, 22, Y], ['100% + 44px', -58, 16, Y], ['100% + 38px', -12, 18, O], ['100% + 38px', 64, 12, B]];
      return h('span', { class: 'pop', style: { fontSize: size + 'px' } }, burst, around.map(([x, y, s, c], k) => at(x, y, s, c, 2.2 + k * 0.3)), h('b', null, text));
    }

    // ---------- slides ----------
    _s_cover(m) {
      return h('div', null,
        h('div', { class: 'pane pa' },
          deco('0 0 480 560', ring(480, 0, 130, '#F7941D') + ring(0, 560, 140, '#3C9BFA'), true),
          h('div', { class: 'jump' }, this._teo('cheer'), h('span', { class: 'floor' }))),
        h('div', { class: 'pane pb' },
          deco('0 0 530 476', ring(590, 440, 130, '#D7EBFE', 3) + ring(472, 492, 98, '#D7EBFE', 3)),
          h('div', { class: 'words' },
            h('p', null, 'Every great story has a main character. ', h('br'), "And right now, it's you" + (m.name ? ', ' + m.name : '') + '!'),
            h('h2', null, 'Ready to ', h('br'), 'unwrap ', h('br'), 'your story?'),
            h('button', { class: 'pill', type: 'button', 'data-next': '', onclick: () => this.next() }, 'Unwrap ' + m.year)))
      );
    }
    _s_hero(m) {
      const c = HERO[m.story], n = fmt(m.hero), wheel = m.story === 'planner';
      const size = n.length > 8 ? 76 : n.length > 6 ? 92 : n.length > 5 ? 110 : 130;
      // Artist and Reviewer: a firework, then the number. Planner: the number counts up while the wheel starts to turn.
      const num = wheel ? this._count('div', 'n run', m.hero, 900, 2400) : h('div', { class: 'n' }, n);
      num.style.fontSize = size + 'px';
      const teo = this._teo(wheel ? 'wheels' : 'spark', wheel ? 'wheel' : '');
      if (wheel) this._startWheel(teo);
      return h('div', null,
        deco('0 0 1040 560', '<path d="M541 560C590 360 690 140 875 0L1040 0L1040 560Z" fill="#FEECDC"/>' + (wheel ? ring(1090, -130, 241, '#3C9BFA') : ring(1040, -78, 241, '#3C9BFA')), true),
        wheel ? null : [firework('fw intro'), firework('fw loop')],
        teo,
        h('div', { class: 'htxt' },
          h('div', null, h('div', { class: 'k' }, c.pre), num, h('div', { class: 'u' }, plural(m.hero, 'piece', 'pieces') + c.post)),
          h('p', { class: 's' }, this._say(c.sub, m.story === 'artist' ? 'sec' : '')))
      );
    }
    // The wheel picture turns by itself, so show a still copy until the number starts to count.
    _startWheel(img) {
      const [head, body] = TEO.wheels.split(',');
      const turning = img.src, run = this._run;
      img.src = head + ',' + btoa(atob(body).replace(/<\/svg>\s*$/, '<style>.wheel,.teo,.dash{animation:none!important}.dash{opacity:0}</style></svg>'));
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      setTimeout(() => { if (run === this._run) img.src = turning; }, 900);
    }
    _s_points(m) {
      const mx = Math.max(...m.points), n = fmt(m.pointsTotal);
      return h('div', null, CORNERS(),
        h('div', { class: 'chead' },
          h('h2', { class: 'line1' }, h('span', null, 'In total, you collected '), this._pop(n, n.length > 8 ? 60 : n.length > 6 ? 80 : 100), h('span', null, plural(m.pointsTotal, ' target point', ' target points'))),
          h('p', { class: 'sub16' }, this._say(m.show.scene ? 'Can you guess your highest score?' : 'Every point is work you moved forward.'))),
        this._monthBars(m.points, (v) => v === mx)
      );
    }
    // Teo throws a star to the number. Used for the top score and for the projects.
    _throw(pre, n, unit, line) {
      const text = fmt(n), S = (x, y, s, c, delay) => sparkle('spk', x, y, s, c, delay);
      const Y = '#FFE58A', w = '#FFFFFF', right = (px) => 'calc(100% + ' + px + 'px)';
      const star = document.createElement('template');
      star.innerHTML = STAR;
      return h('div', null,
        deco('0 0 884 476', LINES('#F7941D') + ring(874, -10, 128, '#F7941D', 30) + ring(0, 454, 150, '#FEECDC', 28) + ring(938, 494, 190, '#fff', 3) + ring(888, 579, 190, '#fff', 3)),
        h('div', { class: 'thrower' }, this._teo('handOnly'), star.content,
          S('203px', '-20px', 20, Y, 2.3), S('284px', '-4px', 15, w, 2.8), S('275px', '56px', 12, Y, 3.3)),
        h('div', { class: 'flash' }),
        h('div', { class: 'score' },
          h('div', { class: 'k' }, pre),
          h('div', { style: { position: 'relative', width: 'max-content' } },
            h('div', { class: 'n', style: { fontSize: (text.length > 8 ? 76 : text.length > 5 ? 100 : 130) + 'px' } }, text),
            S('-32px', '6px', 20, Y, 1.9), S(right(24), '0px', 24, w, 2.2), S(right(34), '86px', 15, Y, 2.8), S('-32px', '100px', 14, w, 2.5), S(right(2), '-14px', 13, Y, 3.1)),
          h('div', { class: 'u' }, unit),
          h('p', { class: 's' }, line))
      );
    }
    _s_scene(m) {
      return this._throw(m.show.points ? 'Drumroll… it was' : 'Your highest score was', m.topScene.points, plural(m.topScene.points, 'target point!', 'target points!'),
        ['Psst… you earned it in ', h('span', { class: 'or' }, MF[m.topScene.month - 1]), '. ', h('small', null, this._say("What's your secret?", 'sec'))]);
    }
    _s_projects(m) {
      return this._throw('You handled', m.projects, m.projects === 1 ? 'project this year' : 'projects this year',
        this._say('Your plans went well, turning every story into something better!', 'sec'));
    }
    _topMonths(m, n) {
      return m.events.map((v, k) => [v, k]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, n).map((x) => x[1]);
    }
    // The line under the most active month(s), as text and orange values. It uses only the numbers that were sent.
    _monthLine(m, top) {
      const total = (k) => (m.byMonth[k] ? sum(top.map((n) => m.byMonth[k][n])) : 0);
      const c = total('comments'), r = total('renditions'), s = total('statuses');
      const or = (t) => h('span', { class: 'or' }, t);
      const times = ['commented ', or(fmt(c)), plural(c, ' time', ' times')];
      const statuses = ['updated ', or(fmt(s)), plural(s, ' status', ' statuses')];
      const month = or(MF[top[0]]);
      const [lead, parts] = m.story === 'artist' ? [['In those months'], [c && times, r && ['uploaded ', or(fmt(r)), plural(r, ' rendition', ' renditions')]]]
        : m.story === 'reviewer' ? [['During ', month], [c && times, s && statuses]]
          : [['In ', month], [s && statuses, c && ['shared ', or(fmt(c)), plural(c, ' comment', ' comments')]]];
      const on = parts.filter(Boolean);
      if (!on.length) return null;
      const out = [...lead, ', you ', ...on[0], ...(on[1] ? [' and ', ...on[1]] : [])];
      out.push(out.pop() + '.');
      return out;
    }
    // The podium: 2, 1, 3 from left to right. Each item has a name, and may have an avatar and a note.
    _podium(items) {
      return h('div', { class: 'pods' }, [1, 0, 2].filter((k) => items[k]).map((k) => h('div', { class: 'pd p' + (k + 1) },
        items[k].avatar || null, h('div', { class: 'nm' }, items[k].name), h('b', null, String(k + 1)), items[k].note ? h('small', null, items[k].note) : null)));
    }
    _s_month(m) {
      const podium = m.story === 'artist';
      const top = this._topMonths(m, podium ? 3 : 1);
      const line = this._monthLine(m, top);
      // Without the monthly numbers there is no line, so the arrow goes after the title.
      const end = (t) => (line ? t : this._say(t));
      const sub = line ? h('p', { class: 'sub16' }, this._say(line)) : null;
      if (podium) {
        const or = (k) => h('span', { class: 'or', style: { fontWeight: 900 } }, MF[top[k]]);
        return h('div', null, confetti(),
          h('div', { class: 'ptop' }, h('h2', null, or(0), ', ', or(1), ', and ', or(2), h('br'), end(' were your 3 most active months')), sub),
          this._podium(top.map((k) => ({ name: MF[k] }))));
      }
      return h('div', null, CORNERS(),
        h('div', { class: 'chead month' }, h('h2', null, this._pop(MF[top[0]], 65, true), h('div', { class: 'rest' }, end(' was your most active month'))), sub),
        this._monthBars(m.events, (v, k) => top.includes(k)));
    }
    _s_people(m) {
      const rev = m.story === 'reviewer';
      const line = (c) => (rev ? fmt(c) + (c === 1 ? ' piece assigned' : ' pieces assigned') : fmt(c) + ' ' + (m.processName || (c === 1 ? 'process' : 'processes')) + ' shared');
      return h('div', null, confetti(),
        h('div', { class: 'ptop' }, h('h2', null, "Guess who you've worked with the most this year"), h('p', { class: 'sub16' }, this._say('Perhaps a little celebration is in order?'))),
        this._podium(m.people.map((p) => ({ name: str(p.display_name), avatar: this._avatar(p), note: line(num(p.count)) }))));
    }
    _s_receipts(m) {
      return h('div', { class: m.tiles.length < 4 ? 'row3' : null },
        h('h2', { class: 'mhead' }, this._say("There's more to your story. It doesn't end there!")),
        h('div', { class: 'tgrid' }, m.tiles.map((t, n) => h('div', { class: 'tile' },
          h('span', { class: 'l' }, t.pre), this._count('strong', null, t.n, 230 + n * 150, 1080), h('span', { class: 'w' }, plural(t.n, t.one, t.many))))));
    }
    _s_entities(m) {
      return h('div', { class: 'row3' },
        h('h2', { class: 'mhead' }, this._say('Your plans tell their own story')),
        h('div', { class: 'tgrid' }, m.ents.slice(0, 3).map((e, n) => h('div', { class: 'tile' },
          h('span', { class: 'l' }, 'You built'), this._count('strong', null, e.count, 230 + n * 150, 1080), h('span', { class: 'w' }, e.name.toLowerCase())))));
    }
    _s_weekday(m) {
      const wv = m.weekday, total = sum(wv), mx = Math.max(...wv), wi = wv.indexOf(mx);
      const pct = wv.map((v) => Math.round(v / total * 100));
      const artist = m.story === 'artist';
      return h('div', null,
        h('div', { class: 'pane pa' },
          h('i', { class: 'ringa' }), h('i', { class: 'ringb' }),
          h('h2', { style: { position: 'relative', zIndex: 2 } }, h('div', { class: 'wday' }, DF[wi]), h('div', { class: 'wl' }, ' is your green-light day')),
          h('p', { style: { marginTop: '20px' } },
            artist ? null : h('div', { class: 'wr' }, 'You green-lit '),
            h('div', { class: 'wpct' }, String(pct[wi]), h('small', null, '%')),
            h('div', { class: 'wr' }, artist ? ' of your pieces got the green light on this day.' : ' of the pieces on this day.')),
          (() => { const b = this._nextBtn('sec corner'); b.style.right = '12px'; b.style.bottom = '20px'; return b; })()),
        h('div', { class: 'pane pb' }, h('div', { class: 'vbars' }, wv.map((v, k) => h('div', { class: k === wi ? 'vb hl' : 'vb' },
          h('i', { style: { height: Math.max(v / mx * 82, 1.6) + '%', animationDelay: (k === wi ? 1.1 : 0.1 + k * 0.08) + 's' } }, h('em', null, pct[k] + '%')),
          h('span', null, DL[k])))))
      );
    }
    _s_cycle(m) {
      const fast = m.cycle.fast;
      return h('div', null,
        deco('0 0 884 476', '<circle cx="830" cy="238" r="400" fill="#D7EBFE"/>' + ring(891, -36, 125, '#F7941D', 30) + ring(889, 501, 190, '#fff', 3) + ring(-7, 483, 129, '#3C9BFA', 28)),
        this._teo('hour'),
        h('div', { class: 'days' },
          h('div', { class: 'k' }, 'On average, your ' + m.levelName + ' took '),
          this._count('div', 'n', m.cycle.avg, 310, 1080),
          h('div', { class: 'u' }, m.cycle.avg === 1 ? ' day' : ' days'),
          fast > 0 ? h('p', { class: 'f' }, 'The fastest one? ', h('b', null, this._count('span', null, fast, 1540, 1080), fast === 1 ? ' day' : ' days')) : null),
        this._nextBtn('corner'));
    }
    _s_tip(m) {
      const t = m.tip;
      const bulb = h('span', { class: 'bulb', 'aria-hidden': 'true' });
      bulb.innerHTML = BULB;
      return h('div', null,
        deco('0 0 1040 560', '<circle cx="944" cy="706" r="724" fill="#D7EBFE"/>' + ring(1040, 560, 160, '#fff') + ring(1040, 0, 105, '#F7941D') + ring(0, 560, 130, '#3C9BFA'), true),
        h('div', { class: 'shade' }), this._teo('painter'),
        h('div', { class: 'tcard' },
          h('h2', null, 'A little look ', h('br'), 'behind the scenes', bulb),
          h('div', { class: 'tipbox' }, h('h3', null, t.title), h('p', null, t.how))),
        this._nextBtn('corner'));
    }
    _s_persona(m) {
      const t = m.type;
      return h('div', null,
        deco('0 0 884 476', LINES('#F7941D') + ring(874, -10, 128, '#F7941D', 30) + ring(-42, 512, 150, '#3C9BFA', 28) + ring(938, 494, 190, '#3C9BFA', 3) + ring(888, 579, 190, '#3C9BFA', 3)),
        h('div', { class: 'shade' }), this._teo(POSE[m.typeKey], m.typeKey + ' t-' + m.typeKey),
        h('div', { class: 'who' },
          h('div', { class: 'k' }, 'Bringing your story to life, you became '),
          h('h2', null, t[0]),
          h('p', { class: 'd' }, t[1]),
          // The first letter of each trait is white. Together they spell a word, such as FIRE.
          h('div', { class: 't' }, t[2].split(' • ').map((x, k) => [k ? h('i', null, ' • ') : null, h('em', null, x[0]), x.slice(1)]).flat())),
        this._nextBtn('corner'));
    }
    _cardStats(m) {
      const hero = m.show.hero ? [{ v: m.hero, n: fmt(m.hero), l: plural(m.hero, 'piece ', 'pieces ') + HERO[m.story].tile }] : [];
      const am = m.show.month ? [{ n: ML[this._topMonths(m, 1)[0]], l: 'your most active month' }] : [];
      const tiles = (k) => m.tiles.slice(0, k).map((t) => ({ v: t.n, n: fmt(t.n), l: t.card }));
      let out;
      if (m.story === 'artist') out = hero.concat(m.show.points ? [{ v: m.pointsTotal, n: fmt(m.pointsTotal), l: 'target points collected' }] : []).concat(tiles(m.show.points ? 1 : 2)).concat(am);
      else if (m.story === 'reviewer') out = hero.concat(tiles(2)).concat(am);
      else {
        const ep = m.ents.find((e) => e.level === 3) || m.ents[0];
        out = hero.concat(m.show.projects ? [{ v: m.projects, n: fmt(m.projects), l: 'projects handled' }] : [])
          .concat(ep ? [{ v: ep.count, n: fmt(ep.count), l: ep.name.toLowerCase() + ' created' }] : []).concat(am);
      }
      return out.slice(0, 4);
    }
    _s_card(m) {
      const stats = this._cardStats(m), star = m.people[0], T = THANKS;
      const grid = h('div', { class: star ? 'sgrid co' : 'sgrid' },
        stats.map((s, k) => {
          const b = s.v === undefined ? h('b', null, s.n) : this._count('b', null, s.v, (2300 + k * 400) / 1.3, 850);
          if (s.n.length > 7) b.style.fontSize = '30px';
          return h('div', { class: stats.length % 2 && k === stats.length - 1 ? 'st wide' : 'st' }, b, h('span', null, s.l));
        }),
        star ? h('div', { class: 'costar' }, this._avatar(star), h('span', null, h('small', null, 'Co-star: '), h('b', null, str(star.display_name)))) : null);
      grid.style.setProperty('--rows', Math.ceil(stats.length / 2));
      return h('div', null,
        deco('0 0 1040 560', ring(1040, 0, 170, '#3C9BFA') + ring(0, 560, 160, '#3C9BFA') + ring(930, 600, 130, '#fff', 16), true),
        h('div', { class: 'scard' },
          h('div', null,
            h('h2', null, h('span', { class: 'a' }, T[0] + (m.name ? ', ' : ' ')), m.name ? h('span', { class: 'b' }, m.name + ', ') : null, h('span', { class: 'c' }, T[1](m.year))),
            h('p', { class: 'r' }, ROLL),
            h('div', { class: 'btnrow' },
              h('button', { class: 'pill pri', type: 'button', onclick: (e) => this._download(e.currentTarget) }, 'Download'))),
          grid));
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
      const text = (t, x, y, w, s, color, align) => { font(w, s); c.fillStyle = color; c.textAlign = align || 'left'; c.fillText(t, x, y); };

      // Background and rings (same as the card slide)
      c.fillStyle = '#F7941D'; c.fillRect(0, 0, LW, LH);
      [['#3C9BFA', LW, 0, 110, 22], ['#3C9BFA', 0, LH, 105, 22], ['#fff', LW - 50, LH + 22, 84, 10]].forEach(([col, x, y, r, w]) => {
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.lineWidth = w; c.strokeStyle = col; c.stroke();
      });
      const logo = await svgImg(LOGO.replace(/currentColor/g, '#fff').replace('class="lg-face"', 'fill="#F7941D"').replace('class="lg-mark"', 'fill="#fff"'));
      if (logo) c.drawImage(logo, 20, 20, 16 * 444.38 / 72.36, 16);

      // Card
      const stats = this._cardStats(m);
      const rows = Math.ceil(stats.length / 2);
      const P = 22, G = 8, SH = 76, X = 20, CW = 380, IW = CW - P * 2;
      const partner = m.people.length ? str(m.people[0].display_name) : '';
      const nameH = m.name ? 36 : 0;
      const CH = P + 36 + nameH + 26 + 26 + 12 + 41 + (rows ? 14 + rows * SH + (rows - 1) * G : 0) + (partner ? G + 46 : 0) + P;
      const Y = Math.max(50, Math.round((LH - CH) / 2) + 10);
      box(X, Y, CW, CH, 20, '#FDF8F4');
      let y = Y + P;
      text(THANKS[0] + (m.name ? ',' : ''), X + P, y, 900, 30, '#232323'); y += 36;
      if (m.name) {
        let s = 30; font(900, s);
        while (s > 16 && c.measureText(m.name + ',').width > IW) font(900, --s);
        text(fit(m.name, IW - 6) + ',', X + P, y + (30 - s) / 2, 900, s, '#F7941D'); y += nameH;
      }
      text(THANKS[1](m.year), X + P, y, 400, 19, '#232323'); y += 26;
      text(ROLL, X + P, y, 400, 19, '#232323'); y += 26 + 12;
      text('Your type', X + P, y, 400, 12, '#6B6B6B');
      font(900, 20); text(fit(m.type[0], IW), X + P, y + 16, 900, 20, '#232323'); y += 41;
      if (rows) {
        y += 14;
        const SW = (IW - G) / 2;
        stats.forEach((s, i) => {
          const wide = stats.length % 2 && i === stats.length - 1, w = wide ? IW : SW;
          const sx = X + P + (i % 2) * (SW + G), sy = y + Math.floor(i / 2) * (SH + G);
          box(sx, sy, w, SH, 10, '#FEECDC');
          font(900, 28); text(fit(s.n, w - 16), sx + w / 2, sy + 15, 900, 28, '#F7941D', 'center');
          font(400, 12); text(fit(s.l, w - 12), sx + w / 2, sy + 48, 400, 12, '#6B6B6B', 'center');
        });
        y += rows * SH + (rows - 1) * G;
      }
      if (partner) {
        y += G;
        box(X + P, y, IW, 46, 10, '#FEECDC');
        text('Co-star', X + P + 12, y + 8, 400, 11, '#6B7280');
        font(700, 14); text(fit(partner, IW - 24), X + P + 12, y + 23, 700, 14, '#F7941D');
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
      return h('div', null,
        deco('0 0 1040 560', ring(1040, 560, 150, '#D7EBFE'), true),
        this._teo('sorry'),
        h('div', { class: 'nw' },
          h('h2', null, 'Not enough to wrap up… ', h('span', { class: 'or' }, 'yet'), '!'),
          h('p', null, "Your story has just started, so how about we wrap one for you next year? We can't wait to share your " + (m.year + 1) + ' story.'),
          h('button', { class: 'pill', type: 'button', onclick: () => this._emit('close') }, 'Back to TESSR')));
    }
  }

  customElements.define('tessr-wrapup', TessrWrapup);
  window.TessrWrapup = TessrWrapup;
})();
