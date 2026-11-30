import type { Metadata } from "next";
import { Suspense } from "react";

import { Card, CardHeader, PageBand, Skeleton } from "@/components/ui";
import { requireActiveCompany } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { DeleteAccountForm } from "./delete-account";
import { NotifyForm } from "./notify-form";
import { ProfileForm } from "./profile-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("profile.metaTitle") };
}

async function ProfileContent() {
  const [{ user, company, companies }, t] = await Promise.all([requireActiveCompany(), getT()]);
  const supabase = await createSupabaseServerClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, phone, job_title, notify_email")
    .eq("id", user.id)
    .single();

  return (
    <>
      <PageBand
        image="/img/dokum-donati.webp"
        imagePosition="object-[center_60%]"
        title={profile?.full_name || t("profile.fallbackTitle")}
        description={user.email ?? undefined}
        actions={
          <>
            <span className="inline-flex items-center gap-2 rounded-full bg-accent-500 px-3 py-1 text-sm font-semibold text-graphite-950">
              {t(`roles.${company.role}`)}
            </span>
            <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-white ring-1 ring-white/20 backdrop-blur-sm">
              {company.display_name ?? company.company_name}
            </span>
          </>
        }
      />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title={t("profile.personalTitle")}
            description={t("profile.personalIntro")}
          />
          <ProfileForm
            initial={{
              full_name: profile?.full_name ?? "",
              phone: profile?.phone ?? "",
              job_title: profile?.job_title ?? "",
            }}
          />
        </Card>
        <Card>
          <CardHeader title={t("profile.accountTitle")} />
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="text-xs text-concrete-400">{t("profile.email")}</dt>
              <dd className="font-medium text-graphite-900">{user.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-concrete-400">
                {t("profile.activeRole")}
              </dt>
              <dd className="font-medium text-graphite-900">
                {t(`roles.${company.role}`)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-concrete-400">
                {t("profile.memberships")}
              </dt>
              <dd>
                <ul className="mt-1 space-y-1">
                  {companies.map((c) => (
                    <li key={c.company_id} className="text-graphite-800">
                      <span className="block font-medium">
                        {c.display_name ?? c.company_name}
                      </span>
                      <span className="block text-xs text-concrete-500">
                        {t(`roles.${c.role}`)}
                      </span>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          </dl>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader title={t("profile.notifyTitle")} description={t("profile.notifyIntro")} />
          <NotifyForm enabled={profile?.notify_email ?? true} />
        </Card>
        <Card className="border-red-200 lg:col-span-3">
          <CardHeader
            title={t("profile.deleteTitle")}
            description={t("profile.deleteIntro")}
          />
          <DeleteAccountForm />
        </Card>
      </div>
    </>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<Skeleton className="h-80 w-full rounded-2xl" />}>
      <ProfileContent />
    </Suspense>
  );
}
