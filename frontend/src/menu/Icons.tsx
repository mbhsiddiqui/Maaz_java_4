const paths = {
  game: "M3 3l4 1 12 13-2 2L4 7z M14 20l6-6m-2 4 4 4M14 9l5-5 3-1-1 4-5 5M10 14l-4 5-2-2 4-5M3 14l7 7m-5-3-3 4",
  guide: "M12 6Q6 3 2 5v14q4-2 10 1 6-3 10-1V5q-5-2-10 1v14M5 9l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1",
  settings: "M10 2h4l.7 3 2 .9 2.7-1.3 2 3.4-2.3 2v4l2.3 2-2 3.4-2.7-1.3-2 .9-.7 3h-4l-.7-3-2-.9-2.7 1.3-2-3.4 2.3-2v-4L2.6 8l2-3.4 2.7 1.3 2-.9z M15.5 12a3.5 3.5 0 1 0-7 0 3.5 3.5 0 1 0 7 0",
  credits: "M5 18C7 9 14 3 22 2q-2 8-6 10h-3l1 1q-2 4-9 5Zm-3 4L16 8M9 21h12",
  sound: "M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6m3-9q6 6 0 12",
  silent: "M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6",
  close: "M5 5l14 14M5 19 19 5",
};
export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export function Crest() {
  return <svg aria-hidden="true" viewBox="0 0 240 72" className="crest" fill="none" stroke="currentColor">
    <path d="M120 2 140 36 120 69 100 36Z M120 11 131 36 120 56 109 36Z" />
    <path strokeWidth="2" d="M114 57 89 29 50 22 77 37 95 39 104 48 81 44 94 53Z M126 57 151 29 190 22 163 37 145 39 136 48 159 44 146 53Z"/>
    <path d="M0 36h62l-6-3m184 3h-62l6-3M102 24a22 22 0 0 1 36 0M102 48a22 22 0 0 0 36 0" />
    <path fill="#73f3e5" d="m120 21 5 14-5 13-5-13Z" />
  </svg>;
}
