import { useEffect, useRef } from 'react';
import './ClearTraceIntro.css';

const SAMPLE_PAYMENTS = [
  ['Meena Tiwari', 'CUST015', 'meena72@upi', 'IRCTC', '16,404.36'],
  ['Divya Pillai', 'CUST039', 'divya27@kotak', 'Uber India', '19,485.29'],
  ['Rohan Mehta', 'CUST008', 'rohan14@oksbi', 'Zomato', '1,284.00'],
  ['Anaya Rao', 'CUST027', 'anaya9@paytm', 'Big Bazaar', '6,720.50'],
  ['Kabir Shah', 'CUST012', 'kabir31@ybl', 'Jio Recharge', '599.00'],
  ['Isha Nair', 'CUST033', 'isha88@hdfcbank', 'Apollo Pharmacy', '2,310.75'],
];

const formatINR = (n) => n.toLocaleString('en-IN');

function buildRowMarkup(p, id) {
  return (
    `<span class="ct-intro-id">TXN0${id}</span>` +
    `<span class="ct-intro-cu"><b>${p[0]}</b><small>${p[1]} · ${p[2]}</small></span>` +
    `<span class="ct-intro-mc">${p[3]}</span>` +
    `<span class="ct-intro-am">₹${p[4]}</span>` +
    `<span><i class="ct-intro-pill ct-intro-${p[5] || 'n'}">${p[6] || 'Normal'}</i></span>`
  );
}

export default function ClearTraceIntro({ onComplete }) {
  const introRef = useRef(null);
  const stageRef = useRef(null);
  const capRef = useRef(null);
  const rowsRef = useRef(null);
  const tblRef = useRef(null);
  const scanRef = useRef(null);
  const k1Ref = useRef(null);
  const k2Ref = useRef(null);
  const v1Ref = useRef(null);
  const v2Ref = useRef(null);
  const v3Ref = useRef(null);
  const v4Ref = useRef(null);
  const feRef = useRef(null);
  const fnRef = useRef(null);
  const fpRef = useRef(null);
  const fpmRef = useRef(null);
  const xxRef = useRef(null);
  const invRef = useRef(null);
  const rbRef = useRef(null);
  const shieldRef = useRef(null);
  const wordsRef = useRef(null);
  const curRef = useRef(null);
  const devLinkRef = useRef(null);

  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const enterFnRef = useRef(null);

  useEffect(() => {
    const intro = introRef.current;
    const stage = stageRef.current;
    const cap = capRef.current;
    const rows = rowsRef.current;
    const tbl = tblRef.current;
    const scan = scanRef.current;
    const k1 = k1Ref.current;
    const k2 = k2Ref.current;
    const v1 = v1Ref.current;
    const v2 = v2Ref.current;
    const v3 = v3Ref.current;
    const v4 = v4Ref.current;
    const fe = feRef.current;
    const fn = fnRef.current;
    const fp = fpRef.current;
    const fpm = fpmRef.current;
    const xx = xxRef.current;
    const inv = invRef.current;
    const rb = rbRef.current;
    const shield = shieldRef.current;
    const cur = curRef.current;
    const devLink = devLinkRef.current;
    const words = wordsRef.current ? Array.from(wordsRef.current.querySelectorAll('span')) : [];

    if (!intro || !rows || !cap || !stage) return undefined;

    let cancelled = false;
    let running = false;
    let done = false;
    let hover = false;
    let tid = 41;
    let evi = 0;
    let tn = 0;
    let nextRow = 0;
    let t0 = 0;
    let fraudRow = null;

    const rafIds = new Set();
    const timeoutIds = new Set();

    const safeTimeout = (fn, ms) => {
      const id = window.setTimeout(() => {
        timeoutIds.delete(id);
        if (!cancelled) fn();
      }, ms);
      timeoutIds.add(id);
      return id;
    };

    const safeRaf = (fn) => {
      const id = window.requestAnimationFrame((ts) => {
        rafIds.delete(id);
        if (!cancelled) fn(ts);
      });
      rafIds.add(id);
      return id;
    };

    const cnt = (el, a, b, ms, fmtFn = formatINR) => {
      if (!el) return;
      const startTs = performance.now();
      const step = (now) => {
        const u = Math.min(1, (now - startTs) / ms);
        el.textContent = fmtFn(Math.round(a + (b - a) * u));
        if (u < 1 && !cancelled) safeRaf(step);
      };
      step(startTs);
    };

    const say = (html) => {
      cap.classList.remove('ct-intro-on');
      safeTimeout(() => {
        cap.innerHTML = html;
        cap.classList.add('ct-intro-on');
      }, 300);
    };

    const addRow = (p) => {
      const r = document.createElement('div');
      r.className = 'ct-intro-row';
      r.innerHTML = buildRowMarkup(p, tid++);
      rows.prepend(r);
      while (rows.children.length > (fraudRow ? 5 : 4)) {
        const last = Array.from(rows.children)
          .reverse()
          .find((x) => x !== fraudRow);
        if (last) last.remove();
        else break;
      }
      return r;
    };

    const addFraud = () => {
      const r = document.createElement('div');
      r.className = 'ct-intro-row';
      fraudRow = r;
      r.innerHTML =
        buildRowMarkup(
          ['Simran Malhotra', 'CUST021', 'simran53@kicici', 'Unknown VPA', '4,85,000.00', 's', 'Scoring…'],
          80
        ) +
        '<div class="ct-intro-ch" data-role="ch">' +
        '<u>High Amount</u><u>Exceeds Balance</u><u>Device Mismatch</u><u>Location Mismatch</u>' +
        '<button type="button" class="ct-intro-btn" data-role="invb">Investigate →</button>' +
        '</div>' +
        '<div class="ct-intro-stamp" data-role="stamp">BLOCKED</div>';
      rows.prepend(r);
      cnt(v3, 79, 80, 300);
      if (fe) fe.style.opacity = '1';
      if (fn) fn.style.opacity = '1';
      if (fp) fp.style.opacity = '1';
      if (fpm && typeof fpm.beginElement === 'function') {
        try {
          fpm.beginElement();
        } catch {
          // ignore SMIL errors in unsupported environments
        }
      }
    };

    const getPill = () => fraudRow?.querySelector('.ct-intro-pill');
    const getChips = () => (fraudRow ? Array.from(fraudRow.querySelectorAll('.ct-intro-ch u')) : []);
    const getInvBtn = () => fraudRow?.querySelector('[data-role="invb"]');
    const getChBox = () => fraudRow?.querySelector('[data-role="ch"]');
    const getStamp = () => fraudRow?.querySelector('[data-role="stamp"]');

    const moveCur = () => {
      const invBtn = getInvBtn();
      if (!cur || !invBtn) return;
      const b = invBtn.getBoundingClientRect();
      cur.style.transition = 'none';
      cur.style.transform = `translate(${window.innerWidth * 0.75}px, ${window.innerHeight * 0.85}px)`;
      cur.style.opacity = '1';
      safeRaf(() => {
        safeRaf(() => {
          cur.style.transition = '';
          cur.style.transform = `translate(${b.left + b.width * 0.55}px, ${b.top + b.height * 0.5}px)`;
        });
      });
    };

    const enter = () => {
      if (done) return;
      done = true;
      running = false;
      intro.classList.add('ct-intro-out');
      window.scrollTo(0, 0);
      safeTimeout(() => {
        onCompleteRef.current?.();
      }, 1050);
    };

    enterFnRef.current = enter;

    const tryEnter = () => {
      if (hover) {
        safeTimeout(tryEnter, 300);
      } else {
        enter();
      }
    };

    const events = [
      [0.2, () => say('<span class="ct-intro-dot"></span>Live UPI payments, <b>monitored in real time</b>')],
      [
        0.5,
        () => {
          nextRow = 1;
          cnt(v3, 62, 79, 3500);
        },
      ],
      [
        4.2,
        () => {
          say('Then — one transfer <em>doesn’t fit the pattern</em>');
          addFraud();
        },
      ],
      [
        5.4,
        () => {
          scan?.classList.add('ct-intro-go');
          words[0]?.classList.add('ct-intro-on');
          say('<b>Detect</b> · screening against six fraud rules');
        },
      ],
      [
        6.2,
        () => {
          const p = getPill();
          if (p) {
            p.className = 'ct-intro-pill ct-intro-f';
            p.textContent = '⚑ Flagged';
          }
          fraudRow?.classList.add('ct-intro-hot');
          cnt(v1, 10, 11, 400);
          k1?.classList.add('ct-intro-pop');
        },
      ],
      [
        6.8,
        () => {
          words[1]?.classList.add('ct-intro-on');
          getChBox()?.classList.add('ct-intro-on');
          say('<b>Analyze</b> · anomaly rules triggered');
        },
      ],
      [7.0, () => getChips()[0]?.classList.add('ct-intro-on')],
      [7.4, () => getChips()[1]?.classList.add('ct-intro-on')],
      [7.8, () => getChips()[2]?.classList.add('ct-intro-on')],
      [8.2, () => getChips()[3]?.classList.add('ct-intro-on')],
      [
        8.4,
        () => {
          const p = getPill();
          if (p) {
            p.className = 'ct-intro-pill ct-intro-c';
            p.textContent = 'Critical';
          }
          cnt(v2, 3, 4, 400);
          k2?.classList.add('ct-intro-pop');
          cnt(v4, 94853, 579853, 900, (n) => '₹' + formatINR(n));
          getInvBtn()?.classList.add('ct-intro-on');
        },
      ],
      [8.7, () => moveCur()],
      [
        9.5,
        () => {
          getInvBtn()?.classList.add('ct-intro-press');
          words[2]?.classList.add('ct-intro-on');
          inv?.classList.add('ct-intro-on');
          if (rb) rb.style.width = '96%';
          say('<b>Investigate</b> · customer risk profile opened');
          safeTimeout(() => {
            if (cur) cur.style.opacity = '0';
          }, 500);
        },
      ],
      [
        10.4,
        () => {
          fraudRow?.classList.add('ct-intro-blk');
          getStamp()?.classList.add('ct-intro-on');
          if (fp) fp.style.opacity = '0';
          fe?.classList.add('ct-intro-cut');
          xx?.classList.add('ct-intro-on');
        },
      ],
      [
        10.9,
        () => {
          intro.classList.add('ct-intro-prot');
          shield?.classList.add('ct-intro-on');
          words[3]?.classList.add('ct-intro-on');
          say('<b>Protect</b> · transaction blocked before settlement');
        },
      ],
      [12.2, () => intro.classList.add('ct-intro-fin')],
      [15.0, () => tryEnter()],
    ];

    const loop = (now) => {
      if (!running || cancelled) return;
      const t = (now - t0) / 1000;
      while (evi < events.length && t >= events[evi][0]) {
        events[evi++][1]();
      }
      if (t > 0.5 && t < 4.0 && t - tn > 0.6) {
        tn = t;
        addRow(SAMPLE_PAYMENTS[nextRow++ % SAMPLE_PAYMENTS.length]);
      }
      if (running && !cancelled) {
        safeRaf(loop);
      }
    };

    const start = () => {
      if (cancelled) return;
      intro.className = 'ct-intro';
      rows.innerHTML = '';
      cap.className = 'ct-intro-cap';
      cap.innerHTML = '';
      shield?.classList.remove('ct-intro-on');
      inv?.classList.remove('ct-intro-on');
      k1?.classList.remove('ct-intro-pop');
      k2?.classList.remove('ct-intro-pop');
      scan?.classList.remove('ct-intro-go');
      if (rb) rb.style.width = '0';
      xx?.classList.remove('ct-intro-on');
      fe?.classList.remove('ct-intro-cut');
      if (fe) fe.style.opacity = '0';
      if (fn) fn.style.opacity = '0';
      if (fp) fp.style.opacity = '0';
      words.forEach((w) => w.classList.remove('ct-intro-on'));
      if (cur) cur.style.opacity = '0';
      if (v1) v1.textContent = '10';
      if (v2) v2.textContent = '3';
      if (v3) v3.textContent = '62';
      if (v4) v4.textContent = '₹94,853';

      tid = 41;
      evi = 0;
      tn = 0;
      nextRow = 0;
      fraudRow = null;
      done = false;
      running = true;
      t0 = performance.now();
      safeRaf(loop);
    };

    const handlePointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      stage.style.setProperty('--ry', `${(e.clientX / window.innerWidth - 0.5) * 4}deg`);
      stage.style.setProperty('--rx', `${(0.5 - e.clientY / window.innerHeight) * 3}deg`);
    };

    const handleTblClick = () => {
      if (!scan) return;
      scan.classList.remove('ct-intro-go');
      void scan.offsetWidth;
      scan.classList.add('ct-intro-go');
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !done) enter();
    };

    const handleDevEnter = () => {
      hover = true;
    };
    const handleDevLeave = () => {
      hover = false;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    tbl?.addEventListener('click', handleTblClick);
    devLink?.addEventListener('pointerenter', handleDevEnter);
    devLink?.addEventListener('pointerleave', handleDevLeave);
    devLink?.addEventListener('focus', handleDevEnter);
    devLink?.addEventListener('blur', handleDevLeave);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) start();
      });
    } else {
      start();
    }

    return () => {
      cancelled = true;
      running = false;
      rafIds.forEach((id) => window.cancelAnimationFrame(id));
      rafIds.clear();
      timeoutIds.forEach((id) => window.clearTimeout(id));
      timeoutIds.clear();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('keydown', handleKeyDown);
      tbl?.removeEventListener('click', handleTblClick);
      devLink?.removeEventListener('pointerenter', handleDevEnter);
      devLink?.removeEventListener('pointerleave', handleDevLeave);
      devLink?.removeEventListener('focus', handleDevEnter);
      devLink?.removeEventListener('blur', handleDevLeave);
    };
  }, []);

  return (
    <section ref={introRef} className="ct-intro" aria-label="ClearTrace intro">
      <div className="ct-intro-logo">
        <div className="ct-intro-lgi">
          <svg
            width="20"
            height="22"
            viewBox="0 0 24 26"
            fill="none"
            stroke="#B42318"
            strokeWidth="2.2"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 2l9 3.5V13c0 5-4 8.5-9 11-5-2.5-9-6-9-11V5.5z" />
            <circle cx="12" cy="11" r="2.6" />
          </svg>
        </div>
        <div className="ct-intro-lgt">
          <b>CLEARTRACE</b>
          <small>Fraud Investigation Platform</small>
        </div>
      </div>

      <button
        type="button"
        className="ct-intro-skip"
        onClick={() => enterFnRef.current?.()}
      >
        Skip Intro →
      </button>

      <div ref={capRef} className="ct-intro-cap" />

      <div ref={stageRef} className="ct-intro-stage">
        <div className="ct-intro-kp">
          <div ref={k1Ref} className="ct-intro-card ct-intro-k ct-intro-k-red">
            <i aria-hidden="true">⛨</i>
            <div>
              <small>Flagged Transactions</small>
              <b ref={v1Ref}>10</b>
            </div>
          </div>
          <div ref={k2Ref} className="ct-intro-card ct-intro-k ct-intro-k-amb">
            <i aria-hidden="true">⚠</i>
            <div>
              <small>Critical Risk Accounts</small>
              <b ref={v2Ref}>3</b>
            </div>
          </div>
          <div className="ct-intro-card ct-intro-k ct-intro-k-navy">
            <i aria-hidden="true">⇄</i>
            <div>
              <small>Total Transactions</small>
              <b ref={v3Ref}>62</b>
            </div>
          </div>
          <div className="ct-intro-card ct-intro-k ct-intro-k-navy">
            <i aria-hidden="true">₹</i>
            <div>
              <small>Total Amount at Risk</small>
              <b ref={v4Ref}>₹94,853</b>
            </div>
          </div>
        </div>

        <div ref={tblRef} className="ct-intro-card ct-intro-tbl">
          <div className="ct-intro-th">
            <b>
              <span className="ct-intro-dot" />
              Recent Transactions
            </b>
            <small>Live UPI feed · rule-based screening</small>
          </div>
          <div ref={rowsRef} />
          <div ref={scanRef} className="ct-intro-scan" />
        </div>

        <div className="ct-intro-side">
          <div className="ct-intro-card">
            <h4>Transaction Network</h4>
            <svg viewBox="0 0 300 190" aria-hidden="true">
              <g stroke="var(--cti-line)" strokeWidth="1.5">
                <path d="M150 95L50 40M150 95L130 22M150 95L245 40M150 95L270 105M150 95L220 165M150 95L120 172" />
              </g>
              <path
                ref={feRef}
                d="M30 150L150 95"
                stroke="#B42318"
                strokeWidth="1.6"
                strokeDasharray="5 5"
                style={{ opacity: 0, transition: 'opacity 0.6s ease' }}
              />
              <g fill="#142B45" opacity="0.85">
                <circle cx="50" cy="40" r="5" />
                <circle cx="130" cy="22" r="5" />
                <circle cx="245" cy="40" r="5" />
                <circle cx="270" cy="105" r="5" />
                <circle cx="220" cy="165" r="5" />
                <circle cx="120" cy="172" r="5" />
              </g>
              <circle
                ref={fnRef}
                cx="30"
                cy="150"
                r="7"
                fill="#B42318"
                style={{ opacity: 0, transition: 'opacity 0.6s ease' }}
              />
              <circle cx="150" cy="95" r="15" fill="var(--cti-card)" stroke="#142B45" strokeWidth="2.5" />
              <circle cx="150" cy="95" r="5" fill="#142B45" />
              <g fill="#142B45">
                <circle r="2.6">
                  <animateMotion dur="2.1s" repeatCount="indefinite" path="M50 40L150 95" />
                </circle>
                <circle r="2.6">
                  <animateMotion dur="2.8s" repeatCount="indefinite" path="M150 95L270 105" />
                </circle>
                <circle r="2.6">
                  <animateMotion dur="2.4s" repeatCount="indefinite" path="M220 165L150 95" />
                </circle>
                <circle r="2.6">
                  <animateMotion dur="3s" repeatCount="indefinite" path="M150 95L130 22" />
                </circle>
              </g>
              <circle ref={fpRef} r="3.6" fill="#B42318" style={{ opacity: 0 }}>
                <animateMotion
                  ref={fpmRef}
                  dur="2.6s"
                  begin="indefinite"
                  repeatCount="indefinite"
                  path="M30 150L150 95"
                />
              </circle>
              <g ref={xxRef} className="ct-intro-xx" stroke="#B42318" strokeWidth="3" strokeLinecap="round">
                <path d="M95 105l12 12M107 105L95 117" />
              </g>
            </svg>
          </div>

          <div ref={invRef} className="ct-intro-card ct-intro-inv">
            <h4>Customer Investigation</h4>
            <div className="ct-intro-av">
              <i>SM</i>
              <div>
                <b>Simran Malhotra</b>
                <small>simran53@kicici · CUST021</small>
              </div>
            </div>
            <div className="ct-intro-sc">
              <span>Heuristic risk score</span>
              <b>96 / 100</b>
            </div>
            <div className="ct-intro-bar">
              <i ref={rbRef} />
            </div>
            <ul>
              <li>4 of 6 fraud rules triggered</li>
              <li>New payee · 02:14 AM</li>
              <li>Device &amp; location mismatch</li>
            </ul>
          </div>
        </div>
      </div>

      <div ref={shieldRef} className="ct-intro-shield">
        <svg viewBox="0 0 120 140" aria-hidden="true">
          <path d="M60 6L108 24V68C108 100 86 124 60 134 34 124 12 100 12 68V24z" fill="#142B45" />
          <path d="M60 6L108 24V34L60 16 12 34V24z" fill="#B42318" />
          <circle cx="56" cy="64" r="19" fill="none" stroke="#FFFFFF" strokeWidth="5" />
          <path d="M70 78l18 18" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" />
          <path
            d="M45 64h6l4-8 5 16 4-8h5"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <div ref={wordsRef} className="ct-intro-words">
        <span>Detect.</span>
        <span>Analyze.</span>
        <span>Investigate.</span>
        <span>Protect.</span>
      </div>

      <div className="ct-intro-final">
        <h1>
          Clear<span>Trace</span>
        </h1>
        <p>Banking Fraud Investigation &amp; Transaction Intelligence Platform</p>
        <p className="ct-intro-by">
          Created by{' '}
          <a
            ref={devLinkRef}
            href="https://dhirajjadhavportfolio.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Dhiraj Jadhav
          </a>
        </p>
      </div>

      <svg ref={curRef} className="ct-intro-cur" viewBox="0 0 22 22" aria-hidden="true">
        <path d="M3 2l15 8-6.5 1.8L8.5 18z" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </section>
  );
}
