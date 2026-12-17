export function AcademicArt() {
  return (
    <svg aria-hidden viewBox="0 0 480 345" className="w-full max-w-[450px]">
      <defs>
        <radialGradient id="halo">
          <stop stopColor="#204ec3" stopOpacity=".32" />
          <stop offset="1" stopColor="#204ec3" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cover" x2="1" y2="1">
          <stop stopColor="#459dff" />
          <stop offset="1" stopColor="#1648de" />
        </linearGradient>
        <linearGradient id="paper" x2="0" y2="1">
          <stop stopColor="#cce8ff" />
          <stop offset="1" stopColor="#679ef5" />
        </linearGradient>
      </defs>
      <ellipse cx="240" cy="176" rx="234" ry="170" fill="url(#halo)" />
      <g fill="none" stroke="#3168cb" opacity=".55" strokeDasharray="4 6">
        <ellipse
          cx="240"
          cy="190"
          rx="203"
          ry="84"
          transform="rotate(-18 240 190)"
        />
        <circle cx="240" cy="174" r="151" />
      </g>
      {[
        [80, 111, 9],
        [387, 80, 12],
        [344, 293, 7],
        [147, 42, 5],
        [57, 250, 5],
        [429, 192, 6],
      ].map(([x, y, r]) => (
        <path
          key={x}
          transform={"translate(" + x + " " + y + ") scale(" + r / 10 + ")"}
          d="M0 -12 Q1 -1 10 0 Q1 1 0 12 Q-1 1 -10 0 Q-1 -1 0 -12"
          fill="#7bc5ff"
        />
      ))}
      <g strokeLinejoin="round" strokeLinecap="round">
        <path
          d="M78 233 238 298 402 233 240 179Z"
          fill="#122e81"
          stroke="#4389ff"
          strokeWidth="3"
        />
        <path
          d="M88 201 240 254 392 201V230L240 288 88 230Z"
          fill="url(#paper)"
        />
        {[0, 6, 12].map((y) => (
          <path
            key={y}
            transform={"translate(0 " + y + ")"}
            d="M89 212 240 269 391 212"
            fill="none"
            stroke="#457adb"
          />
        ))}
        <path
          d="M88 201Q155 172 240 239Q325 172 392 201L240 263Z"
          fill="#eff7ff"
          stroke="#abcfff"
          strokeWidth="2"
        />
        <path d="M240 239V263" stroke="#6293ef" strokeWidth="2" />
        <path d="M305 237 326 229V272L316 267 305 280Z" fill="#2563eb" />
        <path
          d="M153 113V171Q240 231 327 171V113Z"
          fill="url(#cover)"
          stroke="#64acff"
          strokeWidth="2"
        />
        <path
          d="M153 118 240 157 327 118V143L240 181 153 143Z"
          fill="#143fb8"
        />
        <path
          d="M98 105 240 46 382 105 240 164Z"
          fill="url(#cover)"
          stroke="#83c4ff"
          strokeWidth="2"
        />
        <path
          d="M98 105V112L240 172 382 112V105L240 164Z"
          fill="#163d9f"
          stroke="#508eff"
        />
        <path
          d="M240 105 357 132V180"
          stroke="#d5eeff"
          strokeWidth="4"
          fill="none"
        />
        <ellipse cx="240" cy="105" rx="10" ry="5" fill="#deefff" />
        <path d="M357 177 350 207Q357 211 364 207Z" fill="#91caff" />
        <circle cx="357" cy="180" r="6" fill="#f0f8ff" />
      </g>
    </svg>
  );
}
