"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Search, Users, UsersRound } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Modal,
  useToast,
} from "@/components/ui";
import { GROUP_TYPES, GROUP_TYPE_LABELS, type GroupTypeInput } from "@/lib/groups/constants";
import type { GroupSummaryDTO } from "@/lib/groups/types";

export default function TeacherGroupsPage() {
  const router = useRouter();
  const { addToast } = useToast();

  const [groups, setGroups] = useState<GroupSummaryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [typeFilter, setTypeFilter] = useState<"" | GroupTypeInput>("");
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<{
    name: string;
    type: GroupTypeInput;
    description: string;
  }>({ name: "", type: "custom", description: "" });

  const fetchGroups = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (typeFilter) params.set("type", typeFilter);
      if (query) params.set("q", query);

      const res = await fetch(`/api/groups?${params.toString()}`);
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Gruplar yüklenemedi.");
        return;
      }
      setGroups(data.groups || []);
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setLoading(false);
    }
  }, [typeFilter, query]);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);

    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          type: form.type,
          description: form.description || null,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Grup oluşturulamadı.");
        return;
      }

      addToast("Grup başarıyla oluşturuldu.", "success");
      setCreateOpen(false);
      setForm({ name: "", type: "custom", description: "" });
      await fetchGroups();
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6 py-2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Gruplarım
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Sınıf dışı çalışma grupları oluşturun ve üyelerini yönetin.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/teacher/classes">
            <Button variant="outline" size="sm">
              Sınıflar
            </Button>
          </Link>
          <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Yeni Grup
          </Button>
        </div>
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
        <CardContent className="space-y-4 pt-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <form
              className="flex flex-1 gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setQuery(searchInput.trim());
              }}
            >
              <Input
                aria-label="Grup adına göre ara"
                placeholder="Grup adına göre ara..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              <Button type="submit" variant="outline" size="icon" aria-label="Ara">
                <Search className="h-4 w-4" />
              </Button>
            </form>

            <select
              aria-label="Grup tipi filtresi"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "" | GroupTypeInput)}
              className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">Tüm tipler</option>
              {GROUP_TYPES.map((type) => (
                <option key={type} value={type}>
                  {GROUP_TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500">Gruplar yükleniyor...</div>
          ) : groups.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <UsersRound className="h-10 w-10 text-slate-300 dark:text-slate-600" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Henüz grup yok. Özel bir çalışma grubu oluşturarak başlayın.
              </p>
              <Button variant="subtle" size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                Grup Oluştur
              </Button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {groups.map((group) => (
                <div
                  key={group.id}
                  className="flex flex-col gap-3 rounded-card border border-slate-200/80 p-4 dark:border-slate-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold text-slate-900 dark:text-slate-100">
                        {group.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {new Date(group.created_at).toLocaleDateString("tr-TR")} tarihinde
                        oluşturuldu
                      </p>
                    </div>
                    <Badge variant={group.type === "custom" ? "default" : "outline"}>
                      {GROUP_TYPE_LABELS[group.type]}
                    </Badge>
                  </div>

                  {group.description && (
                    <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                      {group.description}
                    </p>
                  )}

                  <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                    <Users className="h-3.5 w-3.5" />
                    {group.member_count} üye
                  </div>

                  <div className="mt-auto pt-1">
                    <Button
                      variant="primary"
                      size="sm"
                      className="w-full"
                      onClick={() => router.push(`/teacher/groups/${group.id}`)}
                    >
                      Yönet
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Yeni Grup Oluştur"
        description="Sınıf bağımsız bir çalışma grubu oluşturun."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Grup Adı"
            required
            minLength={2}
            maxLength={100}
            placeholder="Örn. Kelime Tekrar Grubu"
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
          />

          <div>
            <label
              htmlFor="group-type"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Grup Tipi
            </label>
            <select
              id="group-type"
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
              htmlFor="group-description"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Açıklama (isteğe bağlı)
            </label>
            <textarea
              id="group-description"
              rows={3}
              maxLength={2000}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              İptal
            </Button>
            <Button type="submit" variant="primary" isLoading={creating} disabled={creating}>
              Oluştur
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
