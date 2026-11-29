"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ShieldCheck, Users } from "lucide-react";
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, useToast } from "@/components/ui";
import type { AdminUserDTO } from "@/lib/users/types";
import type { TeacherPermissions } from "@/lib/permissions/types";

type TemplateName = "Junior" | "Standard" | "Lead";

interface PermissionContext {
  profileId: string | null;
  profileName: string | null;
  isTemplate: boolean;
  permissions: TeacherPermissions;
}

type FieldType = "boolean" | "select" | "number";

interface PermissionField {
  key: keyof TeacherPermissions;
  label: string;
  type: FieldType;
  options?: string[];
}

const PERMISSION_FIELDS: PermissionField[] = [
  {
    key: "view_student_game_metrics",
    label: "Öğrenci oyun metrikleri",
    type: "select",
    options: ["none", "own_students", "all_class"],
  },
  {
    key: "view_student_session_logs",
    label: "Oturum kayıtları",
    type: "select",
    options: ["none", "summary", "detailed"],
  },
  {
    key: "view_student_speaking_stats",
    label: "Konuşma istatistikleri",
    type: "select",
    options: ["none", "summary", "detailed"],
  },
  { key: "view_student_error_analysis", label: "Hata analizi", type: "boolean" },
  {
    key: "metrics_time_window",
    label: "Metrik zaman penceresi",
    type: "select",
    options: ["7d", "30d", "90d", "unlimited"],
  },
  { key: "view_student_pii", label: "Öğrenci PII erişimi", type: "boolean" },
  { key: "can_create_events", label: "Etkinlik oluşturma", type: "boolean" },
  { key: "can_create_groups", label: "Grup oluşturma", type: "boolean" },
  { key: "can_start_lesson_call", label: "Ders çağrısı başlatma", type: "boolean" },
  { key: "can_send_pdf", label: "PDF gönderme", type: "boolean" },
  { key: "can_export_data", label: "Veri dışa aktarma", type: "boolean" },
  { key: "can_view_speaking_recordings", label: "Ses kaydı erişimi", type: "boolean" },
  { key: "can_add_outside_students", label: "Sınıf dışı öğrenci daveti", type: "boolean" },
  { key: "max_group_size", label: "Maks. grup üyesi", type: "number" },
  { key: "max_event_participants", label: "Maks. etkinlik katılımcısı", type: "number" },
];

function AdminPermissionsContent() {
  const searchParams = useSearchParams();
  const { addToast } = useToast();

  const [teachers, setTeachers] = useState<AdminUserDTO[]>([]);
  const [loadingTeachers, setLoadingTeachers] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [context, setContext] = useState<PermissionContext | null>(null);
  const [draft, setDraft] = useState<TeacherPermissions | null>(null);
  const [loadingContext, setLoadingContext] = useState(false);
  const [templateName, setTemplateName] = useState<TemplateName>("Standard");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchTeachers = useCallback(async (q: string) => {
    setLoadingTeachers(true);
    setError(null);
    try {
      const params = new URLSearchParams({ role: "TEACHER", limit: "100" });
      if (q) params.set("q", q);
      const res = await fetch(`/api/admin/users?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Öğretmenler yüklenemedi.");
        return;
      }
      setTeachers(data.users || []);
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setLoadingTeachers(false);
    }
  }, []);

  const fetchContext = useCallback(async (teacherId: string) => {
    setLoadingContext(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/teachers/${teacherId}/permissions`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "İzin profili yüklenemedi.");
        return;
      }
      const next: PermissionContext = {
        profileId: data.profileId,
        profileName: data.profileName,
        isTemplate: data.isTemplate,
        permissions: data.permissions,
      };
      setContext(next);
      setDraft(data.permissions);
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setLoadingContext(false);
    }
  }, []);

  useEffect(() => {
    fetchTeachers("");
  }, [fetchTeachers]);

  useEffect(() => {
    const fromQuery = searchParams.get("teacher");
    if (fromQuery) {
      setSelectedId(fromQuery);
    }
  }, [searchParams]);

  useEffect(() => {
    if (selectedId) {
      fetchContext(selectedId);
    }
  }, [selectedId, fetchContext]);

  const selectedTeacher = teachers.find((teacher) => teacher.id === selectedId);

  const applyTemplate = async () => {
    if (!selectedId) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/teachers/${selectedId}/permissions`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Şablon atanamadı.");
        return;
      }
      addToast(`${templateName} şablonu atandı.`, "success");
      await fetchContext(selectedId);
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setSaving(false);
    }
  };

  const saveCustom = async () => {
    if (!selectedId || !draft) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/teachers/${selectedId}/permissions`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customPermissions: draft }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Özel profil kaydedilemedi.");
        return;
      }
      addToast("Özel izin profili oluşturuldu ve atandı.", "success");
      await fetchContext(selectedId);
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setSaving(false);
    }
  };

  const updateDraft = (field: PermissionField, rawValue: string | boolean) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const value =
        field.type === "number" ? Math.max(0, Number(rawValue) || 0) : (rawValue as never);
      return { ...prev, [field.key]: value };
    });
  };

  return (
    <div className="space-y-6 py-2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Öğretmen İzin Profilleri
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Şablon atayın veya öğretmene özel izin matrisi tanımlayın.
          </p>
        </div>
        <Link href="/admin/users">
          <Button variant="outline" size="sm">
            <Users className="mr-1.5 h-4 w-4" />
            Kullanıcılar
          </Button>
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-danger-50 p-3 text-sm text-danger-600 dark:bg-danger-950/30 dark:text-danger-400"
        >
          {error}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Öğretmenler</CardTitle>
            <CardDescription>İzin profilini düzenlemek için seçin.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchTeachers(searchInput.trim());
              }}
            >
              <Input
                aria-label="Öğretmen ara"
                placeholder="İsim veya e-posta..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </form>

            {loadingTeachers ? (
              <p className="py-4 text-sm text-slate-500">Yükleniyor...</p>
            ) : teachers.length === 0 ? (
              <p className="py-4 text-sm text-slate-500">Öğretmen bulunamadı.</p>
            ) : (
              <ul className="max-h-[420px] space-y-1 overflow-y-auto">
                {teachers.map((teacher) => (
                  <li key={teacher.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(teacher.id)}
                      className={`w-full rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                        selectedId === teacher.id
                          ? "bg-primary-100 text-primary-800 dark:bg-primary-950 dark:text-primary-200"
                          : "hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      <span className="block truncate font-medium">{teacher.display_name}</span>
                      <span className="block truncate text-xs text-slate-500">{teacher.email}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          {!selectedId ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
                <ShieldCheck className="h-10 w-10 text-slate-300 dark:text-slate-600" />
                <p className="text-sm text-slate-500">
                  Soldan bir öğretmen seçerek izin profilini görüntüleyin.
                </p>
              </CardContent>
            </Card>
          ) : loadingContext || !context || !draft ? (
            <Card>
              <CardContent className="py-12 text-center text-sm text-slate-500">
                İzin profili yükleniyor...
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>
                    {selectedTeacher?.display_name || "Seçili öğretmen"}
                    <span className="ml-2 align-middle">
                      <Badge variant={context.isTemplate ? "default" : "warning"}>
                        {context.isTemplate ? "Şablon" : "Özel Profil"}
                      </Badge>
                    </span>
                  </CardTitle>
                  <CardDescription>
                    Aktif profil: <strong>{context.profileName || "Standard"}</strong>
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <label
                      htmlFor="template-select"
                      className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                    >
                      Şablon Ata
                    </label>
                    <select
                      id="template-select"
                      value={templateName}
                      onChange={(e) => setTemplateName(e.target.value as TemplateName)}
                      className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                    >
                      <option value="Junior">Junior</option>
                      <option value="Standard">Standard</option>
                      <option value="Lead">Lead</option>
                    </select>
                  </div>
                  <Button variant="primary" isLoading={saving} onClick={applyTemplate}>
                    Şablonu Uygula
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Özel İzin Matrisi</CardTitle>
                  <CardDescription>
                    Değerleri düzenleyip özel profil olarak kaydedin; mevcut şablonlar değişmez.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {PERMISSION_FIELDS.map((field) => (
                    <div
                      key={field.key}
                      className="flex flex-col gap-2 border-b border-slate-100 pb-3 last:border-0 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <label
                        htmlFor={`perm-${field.key}`}
                        className="text-sm text-slate-700 dark:text-slate-300"
                      >
                        {field.label}
                      </label>

                      {field.type === "boolean" ? (
                        <input
                          id={`perm-${field.key}`}
                          type="checkbox"
                          className="h-5 w-5"
                          checked={Boolean(draft[field.key])}
                          onChange={(e) => updateDraft(field, e.target.checked)}
                        />
                      ) : field.type === "select" ? (
                        <select
                          id={`perm-${field.key}`}
                          value={String(draft[field.key])}
                          onChange={(e) => updateDraft(field, e.target.value)}
                          className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                        >
                          {field.options?.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          id={`perm-${field.key}`}
                          type="number"
                          min={0}
                          value={Number(draft[field.key])}
                          onChange={(e) => updateDraft(field, e.target.value)}
                          className="h-10 w-28 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                        />
                      )}
                    </div>
                  ))}

                  <div className="flex justify-end pt-2">
                    <Button variant="primary" isLoading={saving} onClick={saveCustom}>
                      Özel Profil Olarak Kaydet
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminPermissionsPage() {
  return (
    <Suspense
      fallback={<div className="py-16 text-center text-sm text-slate-500">Yükleniyor...</div>}
    >
      <AdminPermissionsContent />
    </Suspense>
  );
}
