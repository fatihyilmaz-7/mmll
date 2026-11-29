"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Mail, UserMinus, UserPlus } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  useToast,
} from "@/components/ui";
import { CLASS_LEVELS, CLASS_LEVEL_LABELS, type ClassLevelInput } from "@/lib/classes/constants";
import type { ClassDetailDTO, ClassMemberDTO } from "@/lib/classes/types";

type MemberRole = "STUDENT" | "TEACHER";

export default function TeacherClassDetailPage() {
  const params = useParams<{ id: string }>();
  const classId = Array.isArray(params.id) ? params.id[0] : params.id;
  const router = useRouter();
  const { addToast } = useToast();

  const [detail, setDetail] = useState<ClassDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState<{
    name: string;
    level: ClassLevelInput;
    description: string;
  }>({ name: "", level: "B1", description: "" });
  const [saving, setSaving] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const [addEmail, setAddEmail] = useState("");
  const [addRole, setAddRole] = useState<MemberRole>("STUDENT");
  const [adding, setAdding] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const fetchDetail = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/classes/${classId}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sınıf yüklenemedi.");
        return;
      }
      const cls = data.class as ClassDetailDTO;
      setDetail(cls);
      setForm({
        name: cls.name,
        level: cls.level,
        description: cls.description || "",
      });
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setLoading(false);
    }
  }, [classId]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const isDirty = useMemo(() => {
    if (!detail) return false;
    return (
      form.name.trim() !== detail.name ||
      form.level !== detail.level ||
      (form.description || null) !== detail.description
    );
  }, [detail, form]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setSaving(true);
    setError(null);

    try {
      const payload: Record<string, unknown> = {};
      if (form.name.trim() !== detail.name) payload.name = form.name.trim();
      if (form.level !== detail.level) payload.level = form.level;
      if ((form.description || null) !== detail.description) {
        payload.description = form.description || null;
      }

      const res = await fetch(`/api/classes/${detail.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Sınıf güncellenemedi.");
        return;
      }

      addToast("Sınıf bilgileri güncellendi.", "success");
      await fetchDetail();
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setSaving(false);
    }
  };

  const toggleArchive = async () => {
    if (!detail) return;
    setArchiving(true);
    setError(null);
    const nextStatus = detail.status === "active" ? "archived" : "active";

    try {
      const res = await fetch(`/api/classes/${detail.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Sınıf güncellenemedi.");
        return;
      }

      addToast(
        nextStatus === "archived" ? "Sınıf arşivlendi." : "Sınıf yeniden aktifleştirildi.",
        "success"
      );
      await fetchDetail();
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setArchiving(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setAdding(true);
    setError(null);

    try {
      const res = await fetch(`/api/classes/${detail.id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: addEmail.trim(), role: addRole }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Üye eklenemedi.");
        return;
      }

      addToast(
        addRole === "STUDENT" ? "Öğrenci sınıfa eklendi." : "Öğretmen sınıfa eklendi.",
        "success"
      );
      setAddEmail("");
      await fetchDetail();
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setAdding(false);
    }
  };

  const handleRemoveMember = async (member: ClassMemberDTO) => {
    if (!detail) return;
    setRemovingId(member.id);
    setError(null);

    try {
      const res = await fetch(`/api/classes/${detail.id}/members/${member.id}`, {
        method: "DELETE",
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Üye çıkarılamadı.");
        return;
      }

      addToast("Üye sınıftan çıkarıldı.", "success");
      setPendingRemove(null);
      await fetchDetail();
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setRemovingId(null);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">Sınıf yükleniyor...</div>;
  }

  if (!detail) {
    return (
      <div className="space-y-4 py-10 text-center">
        <p className="text-sm text-slate-500">{error || "Sınıf bulunamadı."}</p>
        <Button variant="outline" size="sm" onClick={() => router.push("/teacher/classes")}>
          Sınıflara dön
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 py-2">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/teacher/classes"
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Sınıflar
        </Link>
        <Badge variant={detail.status === "active" ? "success" : "outline"}>
          {detail.status === "active" ? "Aktif" : "Arşiv"}
        </Badge>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-danger-50 p-3 text-sm text-danger-600 dark:bg-danger-950/30 dark:text-danger-400"
        >
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{detail.name}</CardTitle>
          <CardDescription>
            {detail.teacher_count} öğretmen · {detail.student_count} öğrenci
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <Input
              label="Sınıf Adı"
              required
              minLength={2}
              maxLength={100}
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            />

            <div>
              <label
                htmlFor="edit-level"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Seviye
              </label>
              <select
                id="edit-level"
                value={form.level}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, level: e.target.value as ClassLevelInput }))
                }
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {CLASS_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {CLASS_LEVEL_LABELS[level]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-description"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Açıklama
              </label>
              <textarea
                id="edit-description"
                rows={3}
                maxLength={2000}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                isLoading={archiving}
                onClick={toggleArchive}
              >
                {detail.status === "active" ? "Sınıfı Arşivle" : "Arşivden Çıkar"}
              </Button>
              <Button type="submit" variant="primary" isLoading={saving} disabled={!isDirty}>
                Değişiklikleri Kaydet
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Öğrenci Ekle</CardTitle>
          <CardDescription>
            Kayıtlı bir kullanıcıyı e-posta adresiyle sınıfa ekleyin. Öğretmen ekleme yalnızca
            yöneticilere açıktır.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddMember} className="flex flex-col gap-2 sm:flex-row">
            <div className="flex-1">
              <Input
                type="email"
                aria-label="Öğrenci e-posta adresi"
                placeholder="ogrenci@ornek.com"
                required
                value={addEmail}
                onChange={(e) => setAddEmail(e.target.value)}
              />
            </div>
            <select
              aria-label="Üye rolü"
              value={addRole}
              onChange={(e) => setAddRole(e.target.value as MemberRole)}
              className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="STUDENT">Öğrenci</option>
              <option value="TEACHER">Öğretmen</option>
            </select>
            <Button type="submit" variant="primary" isLoading={adding} disabled={adding}>
              <UserPlus className="mr-1.5 h-4 w-4" />
              Ekle
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Öğretmenler</CardTitle>
        </CardHeader>
        <CardContent>
          {detail.teachers.length === 0 ? (
            <p className="py-2 text-sm text-slate-500">Henüz öğretmen atanmadı.</p>
          ) : (
            <ul className="divide-y dark:divide-slate-800">
              {detail.teachers.map((member) => (
                <li key={member.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {member.display_name}
                      {detail.created_by === member.id && (
                        <span className="ml-2 text-xs font-normal text-slate-500">(sahip)</span>
                      )}
                    </p>
                    <p className="truncate text-xs text-slate-500">{member.email}</p>
                  </div>
                  {detail.created_by !== member.id && (
                    <RemoveButton
                      member={member}
                      pending={pendingRemove === member.id}
                      removing={removingId === member.id}
                      onAsk={() => setPendingRemove(member.id)}
                      onCancel={() => setPendingRemove(null)}
                      onConfirm={() => handleRemoveMember(member)}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Öğrenciler</CardTitle>
          <CardDescription>Çıkarılan öğrenci yeniden eklenerek aktifleştirilebilir.</CardDescription>
        </CardHeader>
        <CardContent>
          {detail.students.length === 0 ? (
            <p className="py-2 text-sm text-slate-500">Henüz öğrenci yok.</p>
          ) : (
            <ul className="divide-y dark:divide-slate-800">
              {detail.students.map((member) => (
                <li key={member.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {member.display_name}
                    </p>
                    <p className="truncate text-xs text-slate-500">{member.email}</p>
                  </div>
                  <RemoveButton
                    member={member}
                    pending={pendingRemove === member.id}
                    removing={removingId === member.id}
                    onAsk={() => setPendingRemove(member.id)}
                    onCancel={() => setPendingRemove(null)}
                    onConfirm={() => handleRemoveMember(member)}
                  />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex items-center justify-between gap-3 pt-4">
          <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
            <Mail className="h-4 w-4" />
            Yeni öğrencileri davet etmek için davetiye oluşturun.
          </div>
          <Link href="/teacher/invitations">
            <Button variant="outline" size="sm">
              Davetiyeler
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

function RemoveButton({
  member,
  pending,
  removing,
  onAsk,
  onCancel,
  onConfirm,
}: {
  member: ClassMemberDTO;
  pending: boolean;
  removing: boolean;
  onAsk: () => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (pending) {
    return (
      <div className="flex shrink-0 items-center gap-1">
        <Button variant="danger" size="sm" isLoading={removing} onClick={onConfirm}>
          Eminim
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Vazgeç
        </Button>
      </div>
    );
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label={`${member.display_name} adlı üyeyi çıkar`}
      onClick={onAsk}
    >
      <UserMinus className="h-4 w-4" />
    </Button>
  );
}
