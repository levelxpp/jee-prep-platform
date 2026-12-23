import { redirect } from "next/navigation";

// The first Strike Zone page now lives inside Ultimate Practice.
export default function Page() {
  redirect("/dashboard/ai-prep/practice");
}
