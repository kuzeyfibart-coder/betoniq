import { companyTypeLabel, MEMBER_STATUS_LABELS, ROLE_LABELS, type CompanyMember } from '@betoniq/shared';

import { requireActiveCompany } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/** CSV-escape one value (RFC 4180) and neutralise spreadsheet formula injection. */
function cell(value: unknown): string {
  let s = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function rows(header: string[], data: unknown[][]): string {
  return [header, ...data].map((r) => r.map(cell).join(';')).join('\r\n');
}

/**
 * Data export for the active company. Every query runs with the user's JWT,
 * so RLS limits the export to what the user may see.
 */
export async function GET() {
  const { company } = await requireActiveCompany();
  const supabase = await createSupabaseServerClient();
  const [{ data: info }, { data: settings }, { data: plants }, { data: members }] = await Promise.all([
    supabase.from('companies').select('name, legal_name, company_type, tax_number, tax_office, created_at').eq('id', company.company_id).single(),
    supabase.from('company_settings').select('display_name, address, city, district, phone, email, website').eq('company_id', company.company_id).single(),
    supabase.from('plants').select('code, name, address, city, district, phone, is_active, created_at').eq('company_id', company.company_id).order('code'),
    supabase.rpc('company_members', { p_company_id: company.company_id }),
  ]);

  const sections = [
    'ŞİRKET',
    rows(
      ['Ad', 'Ticari unvan', 'Tür', 'Vergi no', 'Vergi dairesi', 'Görünen ad', 'Adres', 'İl', 'İlçe', 'Telefon', 'E-posta', 'Web', 'Oluşturulma'],
      [
        [
          info?.name,
          info?.legal_name,
          info ? companyTypeLabel(info.company_type) : '',
          info?.tax_number,
          info?.tax_office,
          settings?.display_name,
          settings?.address,
          settings?.city,
          settings?.district,
          settings?.phone,
          settings?.email,
          settings?.website,
          info?.created_at,
        ],
      ],
    ),
    '',
    'TESİSLER',
    rows(
      ['Kod', 'Ad', 'Adres', 'İl', 'İlçe', 'Telefon', 'Durum', 'Oluşturulma'],
      (plants ?? []).map((p) => [p.code, p.name, p.address, p.city, p.district, p.phone, p.is_active ? 'Aktif' : 'Arşivde', p.created_at]),
    ),
    '',
    'EKİP',
    rows(
      ['Ad soyad', 'E-posta', 'Rol', 'Durum', 'Davet', 'Aktifleşme', 'Devre dışı', 'Son giriş'],
      ((members ?? []) as CompanyMember[]).map((m) => [
        m.full_name,
        m.email,
        ROLE_LABELS[m.role],
        MEMBER_STATUS_LABELS[m.status] ?? m.status,
        m.invited_at,
        m.activated_at,
        m.disabled_at,
        m.last_sign_in_at,
      ]),
    ),
  ];

  const date = new Date().toISOString().slice(0, 10);
  // BOM so Excel opens UTF-8 (Turkish characters) correctly; ';' separator for Turkish locale.
  return new Response(`﻿${sections.join('\r\n')}\r\n`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="betoniq-disa-aktarim-${date}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
