"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, UserMinus, UserPlus } from "lucide-react";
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
import { GROUP_TYPES, GROUP_TYPE_LABELS, type GroupTypeInput } from "@/lib/groups/constants";
import type { GroupDetailDTO, GroupMemberDTO } from "@/lib/groups/types";

export default function TeacherGroupDetailPage() {
  const params = useParams<{ id: string }>();
  const groupId = Array.isArray(params.id) ? params.id[0] : params.id;
  const router = useRouter();
  const { addToast } = useToast();

  const [detail, setDetail] = useState<GroupDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState<{
    name: string;
    type: GroupTypeInput;
    description: string;
  }>({ name: "", type: "custom", description: "" });
  const [saving, setSaving] = useState(false);

  const [addEmail, setAddEmail] = useState("");
  const [adding, setAdding] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const fetchDetail = useCallback(async () => {
    if (!groupId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/groups/${groupId}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Grup yüklenemedi.");
        return;
      }
      const group = data.group as GroupDetailDTO;
      setDetail(group);
      setForm({
        name: group.name,
        type: group.type,
        description: group.description || "",
      });
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const isDirty = useMemo(() => {
    if (!detail) return false;
    return (
      form.name.trim() !== detail.name ||
      form.type !== detail.type ||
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
      if (form.type !== detail.type) payload.type = form.type;
      if ((form.description || null) !== detail.description) {
        payload.description = form.description || null;
      }

      const res = await fetch(`/api/groups/${detail.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Grup güncellenemedi.");
        return;
      }

      addToast("Grup bilgileri güncellendi.", "success");
      await fetchDetail();
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setAdding(true);
    setError(null);

    try {
      const res = await fetch(`/api/groups/${detail.id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: addEmail.trim() }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Üye eklenemedi.");
        return;
      }

      addToast("Üye gruba eklendi.", "success");
      setAddEmail("");
      await fetchDetail();
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setAdding(false);
    }
  };

  const handleRemoveMember = async (member: GroupMemberDTO) => {
    if (!detail) return;
    setRemovingId(member.id);
    setError(null);

    try {
      const res = await fetch(`/api/groups/${detail.id}/members/${member.id}`, {
        method: "DELETE",
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Üye çıkarılamadı.");
        return;
      }

      addToast("Üye gruptan çıkarıldı.", "success");
      setPendingRemove(null);
      await fetchDetail();
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setRemovingId(null);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">Grup yükleniyor...</div>;
  }

  if (!detail) {
    return (
      <div className="space-y-4 py-10 text-center">
        <p className="text-sm text-slate-500">{error || "Grup bulunamadı."}</p>
        <Button variant="outline" size="sm" onClick={() => router.push("/teacher/groups")}>
          Gruplara dön
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 py-2">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/teacher/groups"
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Gruplar
        </Link>
        <Badge variant={detail.type === "custom" ? "default" : "outline"}>
          {GROUP_TYPE_LABELS[detail.type]}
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
          <CardDescription>{detail.member_count} aktif üye</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <Input
              label="Grup Adı"
              required
              minLength={2}
              maxLength={100}
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            />

            <div>
              <label
                htmlFor="edit-group-type"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Grup Tipi
              </label>
              <select
                id="edit-group-type"
                value={form.type}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, type: e.target.value as GroupTypeInput }))
                }
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {GROUP_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {GROUP_TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="edit-group-description"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Açıklama
              </label>
              <textarea
                id="edit-group-description"
                rows={3}
                maxLength={2000}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="primary" isLoading={saving} disabled={!isDirty}>
                Değişiklikleri Kaydet
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Üye Ekle</CardTitle>
          <CardDescription>
            Kayıtlı bir kullanıcıyı e-posta adresiyle gruba ekleyin.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAddMember} className="flex flex-col gap-2 sm:flex-row">
            <div className="flex-1">
              <Input
                type="email"
                aria-label="Üye e-posta adresi"
                placeholder="ogrenci@ornek.com"
                required
                value={addEmail}
                onChange={(e) => setAddEmail(e.target.value)}
              />
            </div>
            <Button type="submit" variant="primary" isLoading={adding} disabled={adding}>
              <UserPlus className="mr-1.5 h-4 w-4" />
              Ekle
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Üyeler</CardTitle>
          <CardDescription>Çıkarılan üye yeniden eklenerek aktifleştirilebilir.</CardDescription>
        </CardHeader>
        <CardContent>
          {detail.members.length === 0 ? (
            <p className="py-2 text-sm text-slate-500">Henüz üye yok.</p>
          ) : (
            <ul className="divide-y dark:divide-slate-800">
              {detail.members.map((member) => (
                <li key={member.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {member.display_name}
                    </p>
                    <p className="truncate text-xs text-slate-500">{member.email}</p>
                  </div>
                  {pendingRemove === member.id ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="danger"
                        size="sm"
                        isLoading={removingId === member.id}
                        onClick={() => handleRemoveMember(member)}
                      >
                        Eminim
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setPendingRemove(null)}>
                        Vazgeç
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`${member.display_name} adlı üyeyi çıkar`}
                      onClick={() => setPendingRemove(member.id)}
                    >
                      <UserMinus className="h-4 w-4" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
