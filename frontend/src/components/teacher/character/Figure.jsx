// The drawing of the teacher: all body parts in SVG, from back to front. `data-part` names are moved by draw.js.
import { memo } from "react";

const SKIN = ["#ffe3cf", "#f6c6a6", "#dc9773"];
const NAVY = ["#4a659e", "#263c6b", "#14213d"];
const CREAM = ["#fffaf1", "#efe4d3", "#cdbca5"];
const HAIR = ["#b8674a", "#8a3f2b", "#4f2116"];

// The front hair opens like a curtain from a side parting.
const FRINGE_LEFT = "M-22 -96C-34 -70 -58 -52 -66 -16C-68 0 -64 20 -66 48C-80 42 -92 22 -95 -8C-98 -52 -82 -96 -46 -112C-34 -117 -24 -112 -22 -96Z";
const FRINGE_RIGHT = "M-22 -96C-10 -62 30 -56 60 -20C66 -8 64 20 67 50C82 42 94 20 96 -8C99 -56 82 -98 42 -114C10 -126 -26 -120 -36 -108Z";

// A gradient across a limb. draw.js turns it with the limb, so the light always comes from the upper left.
function LimbLight({ id, colours }) {
  return (
    <linearGradient id={id} data-part={id} gradientUnits="userSpaceOnUse">
      <stop offset="0.02" stopColor={colours[0]} />
      <stop offset="0.45" stopColor={colours[1]} />
      <stop offset="1" stopColor={colours[2]} />
    </linearGradient>
  );
}

const Part = ({ name, ...props }) => <path data-part={name} {...props} />;

function Hand({ side }) {
  return (
    <g data-part={`${side}Hand`} stroke="#bf7a57" strokeWidth="1.1" strokeLinejoin="round">
      {[4, 3, 2, 1].map((finger) => <Part key={finger} name={`${side}Finger${finger}`} fill="url(#vtHand)" />)}
      <Part name={`${side}PalmShape`} fill="url(#vtHand)" />
      <Part name={`${side}Finger0`} fill="url(#vtHand)" />
    </g>
  );
}

function Eye({ side }) {
  return (
    <g data-part={`${side}Eye`}>
      <clipPath id={`vt-${side}-eye`}><Part name={`${side}EyeClip`} /></clipPath>
      <g clipPath={`url(#vt-${side}-eye)`}>
        <rect x="-26" y="-32" width="52" height="56" fill="#fffdfb" />
        <ellipse cx="0" cy="-22" rx="26" ry="14" fill="#c9b5b4" opacity="0.42" />
        <g data-part={`${side}Iris`}>
          <circle r="15.6" fill="#3c1a10" />
          <circle r="14.4" fill="url(#vtIris)" />
          <circle r="7.6" fill="#1b0b07" />
          <circle cx="-5" cy="-6" r="4.6" fill="#fff" />
          <circle cx="5.4" cy="6" r="2.1" fill="#fff" opacity="0.75" />
        </g>
      </g>
      <Part name={`${side}Crease`} fill="none" stroke="#b9714f" strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
      <Part name={`${side}LowerLid`} fill="none" stroke="#b9714f" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
      <Part name={`${side}Lash`} fill="#32140d" stroke="#32140d" strokeWidth="1.6" strokeLinejoin="round" />
    </g>
  );
}

function Shoe({ side }) {
  return (
    <g data-part={`${side}Shoe`}>
      <path d="M-15 -16C-17 -4 -19 8 -19 13C-19 18 -14 19 0 19C16 19 28 19 28 13C28 4 16 0 12 -16Z" fill="url(#vtShoe)" />
      <path d="M-19 13C-19 18 -14 19 0 19C16 19 28 19 28 13L28 16C28 21 20 22 0 22C-16 22 -19 21 -19 13Z" fill="#33130c" />
    </g>
  );
}

function Figure() {
  return (
    <>
      <defs>
        {["l", "r"].map((side) => (
          <g key={side}>
            <LimbLight id={`${side}UpperLight`} colours={NAVY} />
            <LimbLight id={`${side}ForeLight`} colours={NAVY} />
            <LimbLight id={`${side}SkinLight`} colours={SKIN} />
            <LimbLight id={`${side}LegLight`} colours={CREAM} />
          </g>
        ))}
        <linearGradient id="vtHand" x1="0" y1="0" x2="1" y2="0.6"><stop stopColor="#ffe3cf" /><stop offset="0.6" stopColor="#f8cbad" /><stop offset="1" stopColor="#eab08d" /></linearGradient>
        <radialGradient id="vtFace" cx="0.4" cy="0.36" r="0.72">
          <stop stopColor="#ffeadb" /><stop offset="0.5" stopColor="#fbd2b6" /><stop offset="0.82" stopColor="#f0b592" /><stop offset="1" stopColor="#d98f6b" />
        </radialGradient>
        <radialGradient id="vtBlush"><stop stopColor="#ee7f6d" stopOpacity="0.5" /><stop offset="1" stopColor="#ee7f6d" stopOpacity="0" /></radialGradient>
        <radialGradient id="vtGlow"><stop stopColor="#fff" stopOpacity="0.75" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <radialGradient id="vtShade"><stop stopColor="#a65436" stopOpacity="0.42" /><stop offset="1" stopColor="#a65436" stopOpacity="0" /></radialGradient>
        <radialGradient id="vtIris" cx="0.5" cy="0.68" r="0.6"><stop stopColor="#d18a4d" /><stop offset="0.55" stopColor="#84431f" /><stop offset="1" stopColor="#4a1f10" /></radialGradient>
        <linearGradient id="vtShirt" x1="0" y1="0" x2="1" y2="0.25"><stop stopColor="#4a659e" /><stop offset="0.38" stopColor="#2b437a" /><stop offset="0.75" stopColor="#1b2c52" /><stop offset="1" stopColor="#111c36" /></linearGradient>
        <linearGradient id="vtPelvis" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#fff7ea" /><stop offset="0.5" stopColor="#efe4d3" /><stop offset="1" stopColor="#cfbfa9" /></linearGradient>
        <linearGradient id="vtNeck" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#cf8460" /><stop offset="0.5" stopColor="#eab08d" /><stop offset="1" stopColor="#f6c9ab" /></linearGradient>
        <linearGradient id="vtBackHair" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#6d2f1f" /><stop offset="0.55" stopColor="#5a2518" /><stop offset="1" stopColor="#43190f" /></linearGradient>
        <linearGradient id="vtHairLeft" x1="0.9" y1="0" x2="0.1" y2="1"><stop stopColor="#a4553a" /><stop offset="0.45" stopColor="#8a3f2b" /><stop offset="1" stopColor="#5b2619" /></linearGradient>
        <linearGradient id="vtHairRight" x1="0" y1="0" x2="0.8" y2="1"><stop stopColor="#bb6b4c" /><stop offset="0.4" stopColor="#8f432e" /><stop offset="1" stopColor="#55220f" /></linearGradient>
        {[["A", HAIR[1], "#6a2c1c"], ["B", "#9c4d35", "#74331f"], ["C", "#b06146", "#83402b"]].map(([name, top, bottom]) => (
          <linearGradient key={name} id={`vtLock${name}`} x1="0" y1="0" x2="0" y2="1"><stop stopColor={top} /><stop offset="1" stopColor={bottom} /></linearGradient>
        ))}
        <linearGradient id="vtShoe" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#b8674a" /><stop offset="1" stopColor="#62291b" /></linearGradient>
        <linearGradient id="vtGold" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff0bd" /><stop offset="0.5" stopColor="#ffd166" /><stop offset="1" stopColor="#b97f1c" /></linearGradient>
        <radialGradient id="vtFloor"><stop stopColor="#14213d" stopOpacity="0.3" /><stop offset="1" stopColor="#14213d" stopOpacity="0" /></radialGradient>
      </defs>

      <g data-part="root">
        <ellipse data-part="shadow" cx="0" cy="0" rx="118" ry="15" fill="url(#vtFloor)" />

        <g data-part="torso1">
          <g data-part="head1"><Part name="backHair" fill="url(#vtBackHair)" /></g>
        </g>

        <g data-part="pelvis">
          <path d="M-49 -30C-57 -14 -60 2 -57 16C-40 34 40 34 57 16C60 2 57 -14 49 -30Z" fill="url(#vtPelvis)" />
        </g>
        {["l", "r"].map((side) => (
          <g key={side}>
            <Shoe side={side} />
            <Part name={`${side}Leg`} fill={`url(#${side}LegLight)`} />
          </g>
        ))}

        <g data-part="torso2">
          <path d="M-19 -270L19 -270C18 -246 24 -238 42 -230L0 -176L-42 -230C-24 -238 -18 -246 -19 -270Z" fill="url(#vtNeck)" />
          <Part name="shirt" fill="url(#vtShirt)" />
          <g data-part="shirtFront">
            <path d="M-3 -200L0 -183L3 -200Z" fill="#f6c9ab" />
            <path d="M-2.5 -184L-2 -22M7 -186C8 -130 8 -70 7 -22" stroke="#0e1830" strokeWidth="1.4" fill="none" opacity="0.55" />
            {[-158, -124, -90, -56].map((y) => <circle key={y} cx="2.3" cy={y} r="2.7" fill="#dfe7f7" />)}
            <path d="M-23 -241C-34 -234 -39 -226 -37 -212L-16 -192L-1 -182C-8 -202 -16 -222 -23 -241Z" fill="#3d578f" />
            <path d="M23 -241C34 -234 39 -226 37 -212L16 -192L1 -182C8 -202 16 -222 23 -241Z" fill="#2a4075" />
            <path d="M-34 -150C-26 -138 -20 -130 -8 -128M32 -152C26 -136 20 -130 12 -128M-40 -62C-28 -52 -18 -48 -8 -50M40 -66C30 -54 22 -50 12 -50" stroke="#0e1830" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity="0.26" />
          </g>
          <Part name="belt" fill="#7a3624" />
          <rect data-part="buckle" x="-8" y="-29" width="16" height="13" rx="3" fill="none" stroke="url(#vtGold)" strokeWidth="3" />
          {["l", "r"].map((side) => <Part key={side} name={`${side}Upper`} fill={`url(#${side}UpperLight)`} />)}

          <g data-part="head2">
            <Part name="faceShape" fill="url(#vtFace)" />
            <clipPath id="vt-face"><Part name="faceClip" /></clipPath>
            <g clipPath="url(#vt-face)"><path data-part="hairShadow" d={`${FRINGE_LEFT}${FRINGE_RIGHT}`} fill="#b4623f" opacity="0.3" /></g>
            {["l", "r"].map((side) => <ellipse key={side} data-part={`${side}Blush`} rx="20" ry="13" fill="url(#vtBlush)" />)}
            <ellipse data-part="foreheadGlow" rx="30" ry="17" fill="url(#vtGlow)" opacity="0.5" />
            {["l", "r"].map((side) => <Eye key={side} side={side} />)}
            {["l", "r"].map((side) => <Part key={side} name={`${side}Brow`} fill="#5b2619" />)}
            <g data-part="nose">
              <ellipse cx="4" cy="1" rx="13" ry="11" fill="url(#vtShade)" />
              <path d="M-7.5 4C-5 8.4 -2.5 7 0 8.6C2.5 7 5 8.4 7.5 4" stroke="#b9694a" strokeWidth="2" strokeLinecap="round" fill="none" />
              <ellipse cx="-1.5" cy="-3" rx="5" ry="5.4" fill="url(#vtGlow)" />
            </g>
            <g data-part="mouth">
              <clipPath id="vt-mouth"><Part name="mouthClip" /></clipPath>
              <Part name="lips" fill="#cf5f58" />
              <Part name="mouthInside" fill="#5d1420" />
              <g clipPath="url(#vt-mouth)">
                <ellipse data-part="tongue" rx="12" ry="8" fill="#e0716f" />
                <Part name="teeth" fill="#fffdfa" />
              </g>
              <Part name="lipLine" fill="none" stroke="#8c2f30" strokeWidth="2.1" strokeLinecap="round" />
              <ellipse data-part="lipGlow" rx="6" ry="1.9" fill="#fff" opacity="0.42" />
              <Part name="dimples" fill="none" stroke="#b9694a" strokeWidth="1.9" strokeLinecap="round" />
            </g>
          </g>

          {["l", "r"].map((side) => (
            <g key={side}>
              <Part name={`${side}LockA`} fill="url(#vtLockA)" />
              <Part name={`${side}LockB`} fill="url(#vtLockB)" />
              <Part name={`${side}LockC`} fill="url(#vtLockC)" />
              <Part name={`${side}LockShine`} fill="none" stroke="#d98e6c" strokeWidth="2.2" strokeLinecap="round" opacity="0.5" />
            </g>
          ))}

          <g data-part="head3">
            <g data-part="frontHair">
              <path d={FRINGE_LEFT} fill="url(#vtHairLeft)" />
              <path d={FRINGE_RIGHT} fill="url(#vtHairRight)" />
              <path d="M-14 -102C16 -82 54 -70 76 -26M-2 -110C34 -100 68 -80 86 -24M14 -114C48 -108 78 -84 91 -14" stroke="#d98e6c" strokeWidth="2.6" strokeLinecap="round" fill="none" opacity="0.42" />
              <path d="M-26 -103C-56 -94 -76 -64 -80 -22M-36 -107C-66 -96 -86 -62 -88 -14" stroke="#c77a58" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity="0.4" />
              <path d="M-20 -97C-22 -104 -26 -108 -34 -110" stroke="#4f2116" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity="0.7" />
            </g>
            {["l", "r"].map((side) => (
              <g key={side} data-part={`${side}Earring`}>
                <circle r="3.4" fill="url(#vtGold)" />
                <path d="M0 3V9" stroke="#c98d25" strokeWidth="1.6" />
                <path d="M0 8C5 17 8.5 21 8.5 26A8.5 8.5 0 0 1 -8.5 26C-8.5 21 -5 17 0 8Z" fill="url(#vtGold)" stroke="#b97f1c" strokeWidth="0.8" />
                <ellipse cx="-2.6" cy="23" rx="1.9" ry="3.6" fill="#fff" opacity="0.8" />
              </g>
            ))}
          </g>

          {["l", "r"].map((side) => (
            <g key={side}>
              <Part name={`${side}ForeSkin`} fill={`url(#${side}SkinLight)`} />
              <Hand side={side} />
              <Part name={`${side}ForeSleeve`} fill={`url(#${side}ForeLight)`} />
              <Part name={`${side}Cuff`} fill="#3d578f" />
            </g>
          ))}
        </g>
      </g>
    </>
  );
}

export default memo(Figure);
