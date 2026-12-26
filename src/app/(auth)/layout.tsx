import { LogoMark, Wordmark } from "@/components/logo";
import { PushForget } from "@/features/push/push-card";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <div className="mb-6 flex items-center gap-4">
        <LogoMark size={68} />
        <div className="space-y-2.5 text-brand-dark">
          <h1><Wordmark height={27} /></h1>
          <p className="leading-tight text-muted">สมุดจดงานสวนยางของบ้านเรา</p>
        </div>
      </div>
      {children}
      <PushForget />
    </main>
  );
}
