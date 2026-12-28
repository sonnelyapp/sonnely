import type { Metadata } from "next"

import { NotFoundBody } from "@/components/pages/not-found"
import { NOT_FOUND_TAB_TITLE } from "@/lib/site"

export const metadata: Metadata = { title: NOT_FOUND_TAB_TITLE }

export default function NotFound() {
  return <NotFoundBody />
}
