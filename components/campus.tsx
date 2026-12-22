export default function Campus({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 480 288" className={className}>
      <circle cx="320" cy="122" r="91" fill="#ffc994" />
      <path d="M0 207Q82 111 231 201T480 129V288H0" fill="#716adc" />
      <path d="M0 220Q126 258 265 191T480 211V288H0" fill="#4943a4" />
      <path d="M57 66h98m-76-9h50m274 26h47M201 33q8-8 16 0 8-8 16 0" stroke="#f3ecff" strokeWidth="4" strokeLinecap="round" fill="none"/>
      <path fill="#afa9fa" d="M80 157h318v100H80z" />
      <path fill="#272668" d="M70 160l19-24h300l22 24z" />
      {[99,133,315,349].map(x => <path key={x} fill="#464193" d={`M${x} 174h18v24h-18z m0 39h18v24h-18z`} />)}
      <path fill="#fff1df" d="M167 129h143v129H167z" />
      <path d="M238 87V36" stroke="white" strokeWidth="3"/>
      <path fill="#f58276" d="M240 36l48 13-48 12z" />
      <path fill="#e0daff" stroke="#302b79" strokeWidth="7" d="M147 140l91-61 92 61z"/>
      <circle cx="238" cy="116" r="15" fill="#fff" />
      <path d="M238 105v11l8 4" stroke="#302b79" strokeWidth="3" fill="none"/>
      <path fill="#39317d" d="M214 258v-59a24 24 0 0 1 48 0v59z"/>
      <path stroke="#bab2ed" strokeWidth="11" d="M185 155v94m107-94v94"/>
      <path stroke="#eeeaff" strokeWidth="8" d="M153 255h171m-184 10h197"/>
      {[60,404,445].map((x,i) => <g key={x} transform={`translate(${x} ${i===2?30:0})`}>
        <ellipse cy="189" rx="24" ry="58" fill={i===2?"#40988e":"#59cbb4"}/>
        <path d="M0 261v-90m0 41 13-17" stroke="#21365d" strokeWidth="4"/>
      </g>)}
      <path fill="#242353" d="M0 242q110-21 201 33h77q98-44 202-11v24H0z"/>
    </svg>
  )
}
