import Image from "next/image"

export function Brand() {
  return <span className="inline-flex shrink-0 items-center gap-2 font-bold tracking-tight">
    <Image src="/teacherhq.svg" width={36} height={36} alt="" priority unoptimized />
    TeacherHQ
  </span>
}
