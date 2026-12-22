import { redirect } from "next/navigation";

// Sign-in, registration and password reset all live on the original page at /.
export default function Page() {
  redirect("/");
}
