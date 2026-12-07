import React from "react";
import { AbsoluteFill, Audio, interpolate, random, staticFile, useCurrentFrame, Easing } from "remotion";
import { loadFont as loadOswald } from "@remotion/google-fonts/Oswald";
import { loadFont as loadVT } from "@remotion/google-fonts/VT323";
import { TL } from "./timeline";

const { fontFamily: OSWALD } = loadOswald("normal", { weights: ["400", "600", "700"], subsets: ["latin"] });
const { fontFamily: VT } = loadVT();

const RED = "#d3162a";
const INK = "#ecebe6";
const BG = "#060606";
const FPS = TL.fps;

// ---------- timing helpers ----------
const norm = (w: string) => w.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[.,;:!?…"']/g, "");
const NW = TL.words.map((w) => ({ ...w, n: norm(w.w) }));
const at = (phrase: string, para: number, nth = 0, end = false): number => {
  const toks = phrase.split(" ").map(norm);
  const p = TL.paras[para];
  const hits: number[] = [];
  for (let k = 0; k <= NW.length - toks.length; k++) {
    if (toks.every((t, j) => NW[k + j].n === t) && NW[k].s >= p.s - 0.3 && NW[k].s <= p.e + 0.3) hits.push(end ? NW[k + toks.length - 1].e : NW[k].s);
  }
  return hits[nth] ?? p.s;
};
const P = (i: number) => TL.paras[i];
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const appear = (t: number, a: number, d = 0.35) => interpolate(t, [a, a + d], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
const draw = (t: number, a: number, d = 0.9) => interpolate(t, [a, a + d], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
const glitchAmt = (t: number) => {
  let g = 0;
  for (const c of TL.cues) if (c.kind === "glitch" || c.kind === "rule") g = Math.max(g, interpolate(t - c.t, [0, 0.05, c.kind === "rule" ? 0.25 : 0.5], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  if (t < TL.coldOpen) g = Math.max(g, 0.55 + 0.45 * random("co" + Math.floor(t * 12)));
  if (t > TL.duration - 0.7) g = Math.max(g, 0.8);
  return g;
};


// emphasis: a character/object glows red and swells slightly while the narration names it
const hiAmt = (t: number, times: number[]) => times.reduce((m, a) => Math.max(m, interpolate(t - a, [-0.05, 0.15, 1.4, 1.9], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })), 0);
const Hi: React.FC<{ t: number; on: number[]; cx: number; cy: number; children: React.ReactNode }> = ({ t, on, cx, cy, children }) => {
  const h = hiAmt(t, on);
  return (
    <g style={{ filter: h > 0.01 ? `drop-shadow(0 0 ${3 + 3 * h}px rgba(211,22,42,${h})) drop-shadow(0 0 ${10 + 18 * h}px rgba(211,22,42,${0.9 * h}))` : undefined }} transform={`translate(${cx},${cy}) scale(${1 + 0.07 * h}) translate(${-cx},${-cy})`}>{children}</g>
  );
};

// ---------- drawing primitives ----------
const S: React.FC<{ d: string; t: number; a: number; dur?: number; color?: string; w?: number; len?: number; fill?: string }> = ({ d, t, a, dur = 0.9, color = INK, w = 6, len = 2000, fill = "none" }) => (
  <path d={d} fill={fill} stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len * draw(t, a, dur)} />
);
const Figure: React.FC<{ x: number; y: number; h: number; t: number; a: number; color?: string; face?: boolean }> = ({ x, y, h, t, a, color = INK, face }) => {
  const r = h * 0.11, neck = y - h + 2 * r, hip = y - h * 0.42;
  return (
    <g>
      <circle cx={x} cy={y - h + r} r={r} fill={face ? BG : "none"} stroke={color} strokeWidth={6} strokeDasharray={400} strokeDashoffset={400 * draw(t, a, 0.6)} />
      <S t={t} a={a + 0.2} color={color} d={`M${x},${neck} L${x},${hip}`} />
      <S t={t} a={a + 0.35} color={color} d={`M${x - h * 0.22},${neck + h * 0.28} L${x},${neck + h * 0.08} L${x + h * 0.22},${neck + h * 0.28}`} />
      <S t={t} a={a + 0.45} color={color} d={`M${x - h * 0.16},${y} L${x},${hip} L${x + h * 0.16},${y}`} />
    </g>
  );
};
const Big: React.FC<{ children: React.ReactNode; o: number; color?: string; size?: number; y?: number; shake?: number; t: number }> = ({ children, o, color = INK, size = 110, y = 0, shake = 0, t }) => {
  const dx = shake ? (random("sx" + Math.floor(t * 30)) - 0.5) * shake : 0;
  const dy = shake ? (random("sy" + Math.floor(t * 30)) - 0.5) * shake : 0;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: `calc(50% + ${y}px)`, transform: `translate(${dx}px, calc(-50% + ${dy + (1 - o) * 18}px))`, opacity: o, textAlign: "center",
      fontFamily: OSWALD, fontWeight: 700, fontSize: size, lineHeight: 1.04, letterSpacing: 1, color, textTransform: "uppercase", padding: "0 160px" }}>{children}</div>
  );
};

// ---------- scenes ----------
type SP = { t: number };

const ColdOpen: React.FC<SP> = ({ t }) => (
  <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
    <div style={{ fontFamily: VT, fontSize: 64, color: INK, opacity: 0.35 + 0.6 * random("f" + Math.floor(t * 10)), letterSpacing: 8 }}>A SOMBRA PARENTAL</div>
    <div style={{ fontFamily: VT, fontSize: 34, color: RED, marginTop: 14, opacity: interpolate(t, [1.2, 1.5], [0, 1], { extrapolateRight: "clamp" }) }}>FITA 01 · NÃO ASSISTA SOZINHO</div>
  </AbsoluteFill>
);

const Hook: React.FC<SP> = ({ t }) => {
  const words = ["SE O SEU PAI", "PEDIR DESCULPAS", "PELA PRIMEIRA VEZ", "NA VIDA..."];
  const starts = [at("se", 0), at("pedir", 0), at("pela", 0), at("na vida", 0)];
  const na = at("nao aceite", 0);
  const top = interpolate(t, [na, na + 0.4], [0, -150], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, top: `calc(42% + ${top}px)`, textAlign: "center", fontFamily: OSWALD, fontWeight: 600, fontSize: 92, color: INK, lineHeight: 1.08 }}>
        {words.map((w, i) => <span key={i} style={{ opacity: appear(t, starts[i], 0.25), marginRight: 26 }}>{w}{i === 1 ? <br /> : null}</span>)}
      </div>
      <Big t={t} o={appear(t, na, 0.12)} color={RED} size={190} y={170} shake={interpolate(t, [na, na + 0.6], [26, 3], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}>NÃO ACEITE.</Big>
    </AbsoluteFill>
  );
};

const Father: React.FC<SP> = ({ t }) => {
  const a = P(1).s, g = at("gritava", 1), c1 = at("culpa", 1, 0), c2 = at("culpa", 1, 1);
  const yell = appear(t, g, 0.15) * (1 - appear(t, g + 1.2, 0.3));
  return (
    <AbsoluteFill>
      <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
        <S t={t} a={a} d="M120,860 L1800,860" w={4} />
        <Hi t={t} on={[at("pai", 1), g]} cx={620} cy={580}><Figure x={620} y={860} h={560} t={t} a={a + 0.1} face /></Hi>
        <Hi t={t} on={[c1, c2]} cx={1180} cy={735}><Figure x={1180} y={860} h={250} t={t} a={a + 0.8} /></Hi>
        {[0, 1, 2].map((k) => <path key={k} d={`M${720 + k * 6},${360 + k * 40} L${830 + k * 30},${330 + k * 45}`} stroke={RED} strokeWidth={6} opacity={yell} strokeLinecap="round" />)}
        <ellipse cx={620} cy={870} rx={240 + 60 * appear(t, c1, 1.5)} ry={26} fill="#000" opacity={0.9} />
      </svg>
      <div style={{ position: "absolute", right: 150, top: 230, textAlign: "right", fontFamily: OSWALD, fontWeight: 700, fontSize: 86, color: RED, textTransform: "uppercase", lineHeight: 1.05 }}>
        <div style={{ opacity: appear(t, c1, 0.2) }}>A culpa</div>
        <div style={{ opacity: appear(t, c1 + 0.25, 0.2) }}>era sua.</div>
        <div style={{ opacity: appear(t, c2, 0.2), color: INK, fontSize: 54, marginTop: 16 }}>Sempre.</div>
      </div>
    </AbsoluteFill>
  );
};

const Receipt: React.FC<SP> = ({ t }) => {
  const a = P(2).s, c = at("conta", 2);
  const lines = ["CAFÉ DA MANHÃ ......... SILÊNCIO", "UM ABRAÇO .............. OBEDIÊNCIA", "AMOR ......................... ???"];
  return (
    <AbsoluteFill>
      <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
        <Hi t={t} on={[c]} cx={960} cy={510}><S t={t} a={a} dur={1.2} len={3200} d="M660,120 L1260,120 L1260,880 L1230,910 L1200,880 L1170,910 L1140,880 L1110,910 L1080,880 L1050,910 L1020,880 L990,910 L960,880 L930,910 L900,880 L870,910 L840,880 L810,910 L780,880 L750,910 L720,880 L690,910 L660,880 Z" /></Hi>
      </svg>
      <div style={{ position: "absolute", left: 700, width: 520, top: 190, fontFamily: VT, color: INK, fontSize: 36, lineHeight: 1.7 }}>
        <div style={{ textAlign: "center", fontSize: 46, opacity: appear(t, a + 0.8) }}>RECIBO · INFÂNCIA</div>
        {lines.map((l, i) => <div key={i} style={{ opacity: appear(t, a + 1.4 + i * 0.9) }}>{l}</div>)}
        <div style={{ marginTop: 40, borderTop: `3px dashed ${INK}`, paddingTop: 20, fontSize: 52, color: RED, opacity: appear(t, c, 0.2) }}>TOTAL: A VIDA TODA</div>
      </div>
    </AbsoluteFill>
  );
};

const Listening: React.FC<SP> = ({ t }) => {
  const a = P(3).s, ps = at("passos", 3), v = at("voz", 3), k = at("chave", 3);
  return (
    <AbsoluteFill>
      <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
        <Hi t={t} on={[at("crianca", 3)]} cx={400} cy={740}><S t={t} a={a} d="M240,760 L900,760 L900,820 L240,820 Z M240,760 L240,660 M900,760 L900,700" />
        <circle cx={330} cy={725} r={34} fill="none" stroke={INK} strokeWidth={6} opacity={appear(t, a + 0.6)} /></Hi>
        <circle cx={318 + Math.sin(t * 2.1) * 6} cy={722} r={5} fill={INK} opacity={appear(t, a + 1.2, 0.1)} /><circle cx={344 + Math.sin(t * 2.1) * 6} cy={722} r={5} fill={INK} opacity={appear(t, a + 1.2, 0.1)} />
        <Hi t={t} on={[ps]} cx={1520} cy={560}><S t={t} a={a + 0.4} d="M1380,820 L1380,300 L1660,300 L1660,820" /></Hi>
        <path d="M1400,820 L1400,320 L1430,320 L1430,820 Z" fill={INK} opacity={0.15 + 0.5 * appear(t, ps, 1.5)} />
        {[0, 1, 2, 3, 4].map((i) => <ellipse key={i} cx={1340 - i * 95} cy={i % 2 ? 900 : 940} rx={20} ry={34} fill={INK} opacity={appear(t, ps + i * 0.32, 0.15) * 0.8} />)}
        <g opacity={appear(t, v, 0.2)} stroke={RED} strokeWidth={6} fill="none">
          {[0, 1, 2].map((i) => <path key={i} d={`M${1700 + i * 30},${470 - i * 20} q${20 + i * 10},${60 + i * 20} 0,${120 + i * 40}`} />)}
        </g>
        <Hi t={t} on={[k]} cx={1550} cy={560}><g opacity={appear(t, k, 0.2)} transform={`translate(1500, 560) rotate(${Math.sin(t * 18) * 6})`} stroke={INK} strokeWidth={6} fill="none">
          <circle cx={0} cy={0} r={26} /><path d="M26,0 L110,0 M80,0 L80,24 M100,0 L100,18" />
        </g></Hi>
      </svg>
      <div style={{ position: "absolute", left: 200, top: 170, fontFamily: OSWALD, fontWeight: 600, fontSize: 64, color: INK, textTransform: "uppercase", lineHeight: 1.2 }}>
        <div style={{ opacity: appear(t, ps) }}>Os passos.</div>
        <div style={{ opacity: appear(t, v) }}>O tom da voz.</div>
        <div style={{ opacity: appear(t, k), color: RED }}>A chave.</div>
      </div>
    </AbsoluteFill>
  );
};

const Apology: React.FC<SP> = ({ t }) => {
  const a = P(4).s, b = at("bater", 4), s = at("sentar", 4), md = at("me desculpa", 4);
  const knock = Math.max(0, Math.sin((t - b - 0.3) * 40)) * (t > b + 0.3 && t < b + 1.6 ? 8 : 0);
  return (
    <AbsoluteFill>
      <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
        <g transform={`translate(${knock},0)`} opacity={1 - appear(t, s, 0.5)}>
          <Hi t={t} on={[b]} cx={960} cy={550}><S t={t} a={a} d="M760,900 L760,200 L1160,200 L1160,900" /></Hi>
          <circle cx={1110} cy={560} r={14} fill={INK} opacity={appear(t, a + 0.6)} />
        </g>
        <g opacity={appear(t, s, 0.5)}>
          <S t={t} a={s} d="M300,800 L1000,800 L1000,860 L300,860 Z M300,800 L300,700 M1000,800 L1000,740" />
          <g transform={`translate(${interpolate(t, [s, s + 2.2], [380, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease })}, ${Math.abs(Math.sin((t - s) * 5)) * -10 * (t < s + 2.2 ? 1 : 0)})`}>
            <Hi t={t} on={[md]} cx={920} cy={590}><Figure x={920} y={800} h={420} t={t} a={s} face /></Hi>
          </g>
          <circle cx={400} cy={765} r={32} fill="none" stroke={INK} strokeWidth={6} opacity={appear(t, s + 0.4)} />
        </g>
      </svg>
      <div style={{ position: "absolute", left: 0, right: 0, top: 120, textAlign: "center", fontFamily: VT, fontSize: 58, color: RED, opacity: appear(t, b + 0.3, 0.1) * (1 - appear(t, s, 0.3)) }}>TOC. TOC.</div>
      <div style={{ position: "absolute", right: 160, top: 300, width: 640, fontFamily: OSWALD, fontStyle: "italic", fontWeight: 400, fontSize: 78, color: INK, opacity: appear(t, md, 0.4), textShadow: `3px 0 ${RED}` }}>“Me desculpa, filho...”</div>
    </AbsoluteFill>
  );
};

const RuleCard: React.FC<{ t: number; n: number; s: number }> = ({ t, n, s }) => {
  const o = appear(t, s, 0.08) * (1 - appear(t, s + 1.6, 0.3));
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: o }}>
      <div style={{ fontFamily: OSWALD, fontWeight: 700, fontSize: 230, color: INK, letterSpacing: 4 }}>REGRA Nº{n}</div>
      <div style={{ width: interpolate(t, [s, s + 0.6], [0, 900], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease }), height: 10, background: RED, marginTop: 10 }} />
    </AbsoluteFill>
  );
};

const Rule1: React.FC<SP> = ({ t }) => {
  const s = P(5).s, b = s + 1.7, q = at("quer ver", 5);
  const wide = appear(t, q, 0.3);
  const eye = (cx: number) => (
    <g key={cx}>
      <path d={`M${cx - 170},540 Q${cx},${420 - wide * 60} ${cx + 170},540 Q${cx},${660 + wide * 60} ${cx - 170},540 Z`} fill="none" stroke={INK} strokeWidth={7} />
      <circle cx={cx + (wide > 0.5 ? 0 : Math.sin(t * 1.3) * 70 + (random("lk" + Math.floor(t / 1.7)) - 0.5) * 50)} cy={540 + Math.cos(t * 0.9) * 18 * (1 - wide)} r={52 - wide * 34} fill={wide > 0.5 ? RED : INK} />
      <rect x={cx - 175} y={420} width={350} height={240 * (((t * 10) % 37) < 1.6 && wide < 0.5 ? 1 : 0)} fill={BG} />
      <path d={`M${cx - 170},540 L${cx + 170},540`} stroke={INK} strokeWidth={7} opacity={((t * 10) % 37) < 1.6 && wide < 0.5 ? 1 : 0} />
    </g>
  );
  return (
    <AbsoluteFill>
      <RuleCard t={t} n={1} s={s} />
      <AbsoluteFill style={{ opacity: appear(t, b, 0.4) }}>
        <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}><Hi t={t} on={[at("olhos", 5), q]} cx={960} cy={540}>{[700, 1220].map(eye)}</Hi></svg>
        <Big t={t} o={1} size={84} y={-330}>Não olhe nos olhos dele.</Big>
        <Big t={t} o={wide} size={74} y={330} color={RED}>Ela quer ver.</Big>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Rule2: React.FC<SP> = ({ t }) => {
  const s = P(6).s, b = s + 1.7, tb = at("tudo bem", 6), bu = at("buscar", 6);
  const strike = interpolate(t, [tb + 0.2, tb + 0.6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <RuleCard t={t} n={2} s={s} />
      <AbsoluteFill style={{ opacity: appear(t, b, 0.4) }}>
        <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
          <Hi t={t} on={[at("frase", 6)]} cx={960} cy={540}><path d="M560,380 L1360,380 Q1400,380 1400,420 L1400,620 Q1400,660 1360,660 L900,660 L820,760 L830,660 L560,660 Q520,660 520,620 L520,420 Q520,380 560,380 Z" fill="none" stroke={INK} strokeWidth={6} /></Hi>
          <path d={`M580,520 L${580 + 760 * strike},520`} stroke={RED} strokeWidth={16} strokeLinecap="round" />
        </svg>
        <Big t={t} o={1} size={110} y={-20}>"Está tudo bem."</Big>
        <Big t={t} o={appear(t, bu - 1.2)} size={62} y={-380} color={RED}>É isso que ela veio buscar.</Big>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Rule3: React.FC<SP> = ({ t }) => {
  const s = P(7).s, b = s + 1.7, d0 = at("conte", 7), dv = at("deveria ter", 7, 0, true);
  const fingers = 6;
  const shown = (i: number) => appear(t, d0 + 0.4 + i * ((dv - d0 - 0.4) / fingers), 0.12);
  return (
    <AbsoluteFill>
      <RuleCard t={t} n={3} s={s} />
      <AbsoluteFill style={{ opacity: appear(t, b, 0.4) }}>
        <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
          <S t={t} a={b} dur={1.2} len={2600} d="M560,1000 L560,560 Q560,360 760,360 L1160,360 Q1360,360 1360,560 L1360,1000" />
          <S t={t} a={b + 0.4} d="M760,360 L760,300 M1160,360 L1160,300" w={4} />
          <Hi t={t} on={[at("dedos", 7), at("dedos", 7, 1)]} cx={960} cy={560}>{Array.from({ length: fingers }).map((_, i) => (
            <g key={i} opacity={shown(i)}>
              <path d={`M${720 + i * 95},640 L${730 + i * 95},${520 - (i === 5 ? 50 : 0)}`} stroke={i === 5 ? RED : INK} strokeWidth={22} strokeLinecap="round" />
              <text x={730 + i * 95} y={460 - (i === 5 ? 50 : 0)} textAnchor="middle" fill={i === 5 ? RED : INK} fontFamily={VT} fontSize={70}>{i + 1}</text>
            </g>
          ))}
          <path d="M690,640 Q1000,720 1290,640" stroke={INK} strokeWidth={10} fill="none" opacity={shown(0)} /></Hi>
        </svg>
        <Big t={t} o={1} size={72} y={-410}>Conte os dedos nas suas costas.</Big>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const Clock: React.FC<SP> = ({ t }) => {
  const a = P(8).s, m = at("nao se mexa", 8), r = at("nao respire", 8), tv = at("tres vezes", 8, 0, true);
  const sec = Math.floor(t - a);
  const flash = [0, 1, 2].reduce((acc, k) => Math.max(acc, interpolate(t - (tv + 0.25 + k * 0.55), [0, 0.04, 0.3], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })), 0);
  const ang = (deg: number, len: number) => `M960,520 L${960 + Math.sin((deg * Math.PI) / 180) * len},${520 - Math.cos((deg * Math.PI) / 180) * len}`;
  return (
    <AbsoluteFill>
      <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
        <Hi t={t} on={[at("relogio", 8)]} cx={960} cy={520}><circle cx={960} cy={520} r={260} fill={flash > 0.1 ? "#2a0507" : "none"} stroke={INK} strokeWidth={8} strokeDasharray={1700} strokeDashoffset={1700 * draw(t, a, 0.8)} />
        {Array.from({ length: 12 }).map((_, i) => <path key={i} d={ang(i * 30, 260).replace("M960,520", `M${960 + Math.sin((i * Math.PI) / 6) * 225},${520 - Math.cos((i * Math.PI) / 6) * 225}`)} stroke={INK} strokeWidth={6} opacity={appear(t, a + 0.5)} />)}
        <path d={ang(90 - 2.5, 140)} stroke={INK} strokeWidth={12} strokeLinecap="round" opacity={appear(t, a + 0.7)} />
        <path d={ang(354, 210)} stroke={INK} strokeWidth={8} strokeLinecap="round" opacity={appear(t, a + 0.7)} />
        <path d={ang(sec * 6 + 300, 230)} stroke={RED} strokeWidth={4} opacity={appear(t, a + 0.7)} /></Hi>
      </svg>
      <div style={{ position: "absolute", left: 120, top: 380, fontFamily: OSWALD, fontWeight: 700, fontSize: 82, color: INK, textTransform: "uppercase", lineHeight: 1.15 }}>
        <div style={{ opacity: appear(t, m) }}>Não se mexa.</div>
        <div style={{ opacity: appear(t, r), color: RED }}>Não respire.</div>
      </div>
      <div style={{ position: "absolute", right: 140, top: 440, fontFamily: VT, fontSize: 110, color: flash > 0.1 ? RED : INK, opacity: appear(t, a + 1) }}>02:59</div>
    </AbsoluteFill>
  );
};

const FrontDoor: React.FC<SP> = ({ t }) => {
  const a = P(9).s, pf = at("porta da frente", 9), g = at("gritando", 9);
  const open = appear(t, pf, 1.6);
  return (
    <AbsoluteFill>
      <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
        <S t={t} a={a} dur={1.4} len={3000} d="M200,300 L420,300 L420,420 L640,420 L640,540 L860,540 L860,660 L1080,660 L1080,780 L1300,780 L1300,900 L1800,900" />
        <Hi t={t} on={[pf]} cx={1575} cy={700}><S t={t} a={a + 0.5} d="M1450,900 L1450,500 L1700,500 L1700,900" /></Hi>
        <path d={`M1450,500 L${1450 + 250 * open},${500 - 30 * open} L${1450 + 250 * open},${900 + 30 * open} L1450,900 Z`} fill={INK} opacity={0.85 * open} />
        <path d={`M1450,900 L${1450 - 700 * open},1080 L${1450 + 260 * open},1080 L1700,900 Z`} fill={INK} opacity={0.12 * open} />
        <Figure x={1575} y={900} h={340} t={t} a={pf + 0.9} color={BG} />
      </svg>
      <Big t={t} o={appear(t, g, 0.1)} size={150} y={-300} color={RED} shake={18}>"FILHO!"</Big>
    </AbsoluteFill>
  );
};

const Smile: React.FC<SP> = ({ t }) => {
  const a = P(10).s, sr = at("sorrindo", 10), tb = at("tudo bem", 10);
  const w = appear(t, sr, 1.2);
  return (
    <AbsoluteFill>
      <svg viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0 }}>
        <S t={t} a={a} d="M260,820 L1660,820 L1660,880 L260,880 Z" />
        <Hi t={t} on={[at("coisa", 10), sr]} cx={960} cy={560}><S t={t} a={a + 0.4} d="M960,820 L960,420" />
        <circle cx={960} cy={330} r={92} fill={BG} stroke={INK} strokeWidth={7} strokeDasharray={600} strokeDashoffset={600 * draw(t, a + 0.3, 0.6)} />
        <circle cx={925} cy={312} r={9} fill={INK} opacity={appear(t, a + 0.8)} /><circle cx={995} cy={312} r={9} fill={INK} opacity={appear(t, a + 0.8)} />
        <path d={`M${960 - 20 - 50 * w},${350} Q960,${360 + 70 * w} ${960 + 20 + 50 * w},${350}`} stroke={RED} strokeWidth={7} fill="none" opacity={w > 0.02 ? 1 : 0} />
        {Array.from({ length: 7 }).map((_, i) => { const x = 960 - 54 * w + i * 18 * w; return <path key={i} d={`M${x},${352} L${x},${352 + 22 * w * Math.sin(((i + 1) / 8) * Math.PI)}`} stroke={RED} strokeWidth={3} opacity={w} />; })}
        <S t={t} a={a + 0.6} d="M960,500 L820,620 M960,500 L1100,620 M960,700 L840,820 M960,700 L1080,820" /></Hi>
      </svg>
      <Big t={t} o={appear(t, tb, 0.5) * 0.85} size={60} y={400}>Está tudo bem?</Big>
    </AbsoluteFill>
  );
};

const Reveal: React.FC<SP> = ({ t }) => {
  const a = P(11).s, pd = at("foi quem pediu", 11);
  return (
    <AbsoluteFill>
      <Big t={t} o={appear(t, a + 0.6) * (1 - appear(t, pd, 0.1) * 0.6)} size={76} y={-160}>O monstro nunca foi quem gritava.</Big>
      <Big t={t} o={appear(t, pd, 0.06)} size={150} y={90} color={RED} shake={interpolate(t, [pd, pd + 1.2], [30, 4], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}>Foi quem pediu desculpas.</Big>
    </AbsoluteFill>
  );
};

const Outro: React.FC<SP> = ({ t }) => {
  const a = P(12).s, ins = at("inscreva-se", 12);
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
      <div style={{ fontFamily: OSWALD, fontWeight: 700, fontSize: 120, color: INK, opacity: appear(t, a), textTransform: "uppercase" }}>Regras 4 e 5</div>
      <div style={{ fontFamily: OSWALD, fontWeight: 400, fontSize: 56, color: INK, opacity: appear(t, a + 0.8), letterSpacing: 6 }}>NO VÍDEO COMPLETO</div>
      <div style={{ marginTop: 70, border: `5px solid ${RED}`, padding: "16px 60px", fontFamily: OSWALD, fontWeight: 700, fontSize: 64, color: RED, opacity: appear(t, ins, 0.2), transform: `scale(${1 + 0.04 * Math.sin(t * 6) * appear(t, ins)})` }}>INSCREVA-SE</div>
    </AbsoluteFill>
  );
};

const EndCard: React.FC<SP> = ({ t }) => {
  const a = P(12).e + 0.4;
  return (
    <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: appear(t, a, 0.5) }}>
      <div style={{ fontFamily: VT, fontSize: 96, color: INK, letterSpacing: 10, opacity: 0.6 + 0.4 * random("e" + Math.floor(t * 8)) }}>A SOMBRA PARENTAL</div>
      <div style={{ fontFamily: OSWALD, fontStyle: "italic", fontSize: 44, color: RED, marginTop: 18 }}>Todo pedido de desculpas tem um preço.</div>
    </AbsoluteFill>
  );
};

const SCENES: { from: number; to: number; C: React.FC<SP> }[] = [
  { from: 0, to: TL.coldOpen, C: ColdOpen },
  { from: TL.coldOpen, to: P(1).s - 0.15, C: Hook },
  { from: P(1).s - 0.15, to: P(2).s - 0.15, C: Father },
  { from: P(2).s - 0.15, to: P(3).s - 0.15, C: Receipt },
  { from: P(3).s - 0.15, to: P(4).s - 0.15, C: Listening },
  { from: P(4).s - 0.15, to: P(5).s - 1.4, C: Apology },
  { from: P(5).s - 1.4, to: P(6).s - 1.4, C: Rule1 },
  { from: P(6).s - 1.4, to: P(7).s - 1.4, C: Rule2 },
  { from: P(7).s - 1.4, to: P(8).s - 0.15, C: Rule3 },
  { from: P(8).s - 0.15, to: P(9).s - 0.15, C: Clock },
  { from: P(9).s - 0.15, to: P(10).s - 0.15, C: FrontDoor },
  { from: P(10).s - 0.15, to: P(11).s - 1.1, C: Smile },
  { from: P(11).s - 1.1, to: P(12).s - 0.15, C: Reveal },
  { from: P(12).s - 0.15, to: P(12).e + 0.4, C: Outro },
  { from: P(12).e + 0.4, to: TL.duration + 1, C: EndCard },
];

// ---------- VHS layer ----------
const VHS: React.FC<{ t: number; frame: number }> = ({ t, frame }) => {
  const g = glitchAmt(t);
  const bars = g > 0.2 ? Array.from({ length: 3 }).map((_, i) => ({ y: random(`b${frame}${i}`) * 1080, h: 8 + random(`h${frame}${i}`) * 50 * g })) : [];
  const clock = `03:${String(Math.floor(t / 60)).padStart(2, "0")}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <AbsoluteFill style={{ background: "repeating-linear-gradient(0deg, rgba(255,255,255,0.015) 0px, rgba(255,255,255,0.015) 1px, transparent 2px, transparent 4px)" }} />
      <svg width="1920" height="1080" style={{ position: "absolute", inset: 0, opacity: 0.03 + 0.2 * g }}>
        <filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={frame % 97} /><feColorMatrix type="saturate" values="0" /></filter>
        <rect width="1920" height="1080" filter="url(#n)" />
      </svg>
      {bars.map((b, i) => <div key={i} style={{ position: "absolute", left: 0, right: 0, top: b.y, height: b.h, background: "rgba(236,235,230,0.18)", mixBlendMode: "screen" }} />)}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.75) 100%)" }} />
      <div style={{ position: "absolute", left: 70, top: 50, fontFamily: VT, fontSize: 44, color: INK, opacity: 0.75 }}>PLAY ▶</div>
      <div style={{ position: "absolute", left: 70, bottom: 50, fontFamily: VT, fontSize: 40, color: INK, opacity: 0.7 }}>SAB · {clock}</div>
      <div style={{ position: "absolute", right: 70, top: 50, fontFamily: VT, fontSize: 40, color: RED, opacity: 0.6 + 0.4 * (Math.floor(t * 1.5) % 2) }}>● REC</div>
    </AbsoluteFill>
  );
};

export const SombraDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const g = glitchAmt(t);
  const jx = g > 0.05 ? (random("jx" + frame) - 0.5) * 40 * g : 0;
  const breathe = 1 + 0.012 * Math.sin(t * 0.5);
  return (
    <AbsoluteFill style={{ background: BG, overflow: "hidden" }}>
      <Audio src={staticFile("videos/sombra-demo/mix.wav")} />
      <AbsoluteFill style={{ transform: `translateX(${jx}px) scale(${breathe})`, filter: g > 0.05 ? `drop-shadow(${6 * g}px 0 0 rgba(211,22,42,0.8)) drop-shadow(${-6 * g}px 0 0 rgba(80,200,255,0.5))` : undefined }}>
        {SCENES.map(({ from, to, C }, i) => {
          if (t < from || t >= to) return null;
          const fadeIn = interpolate(t, [from, from + 0.25], [0, 1], { extrapolateRight: "clamp" });
          const fadeOut = interpolate(t, [to - 0.25, to], [1, 0], { extrapolateLeft: "clamp" });
          const k = interpolate(t, [from, to], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const dir = i % 2 ? 1 : -1;
          const cam = `scale(${1.0 + 0.09 * Easing.inOut(Easing.quad)(k)}) translate(${dir * 28 * k}px, ${-14 * k}px) rotate(${dir * 0.6 * k}deg)`;
          const flick = random("fl" + Math.floor(t * 6)) > 0.93 ? 0.55 : 1;
          return <AbsoluteFill key={i} style={{ opacity: Math.min(fadeIn, fadeOut) * flick, transform: cam }}><C t={t} /></AbsoluteFill>;
        })}
      </AbsoluteFill>
      <VHS t={t} frame={frame} />
    </AbsoluteFill>
  );
};
