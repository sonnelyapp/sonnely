import Link from "next/link"
import { buttonVariants } from "@/components/ui/button"

export function ComingSoon({ title, description }: { title: string; description: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-32 text-center">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-muted-foreground">{description}</p>
      <Link href="/" className={buttonVariants({ variant: "outline", className: "mt-4" })}>
        홈으로
      </Link>
    </div>
  )
}
