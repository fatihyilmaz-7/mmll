"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, BookOpen, Plus, RotateCcw, Search, Users } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  Input,
  Modal,
  useToast,
} from "@/components/ui";
import { CLASS_LEVELS, CLASS_LEVEL_LABELS, type ClassLevelInput } from "@/lib/classes/constants";
import type { ClassSummaryDTO } from "@/lib/classes/types";

type StatusFilter = "all" | "active" | "archived";

export default function TeacherClassesPage() {
  const router = useRouter();
  const { addToast } = useToast();

  const [classes, setClasses] = useState<ClassSummaryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [levelFilter, setLevelFilter] = useState<"" | ClassLevelInput>("");
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<{
    name: string;
    level: ClassLevelInput;
    description: string;
  }>({ name: "", level: "B1", description: "" });
  const [actionId, setActionId] = useState<string | null>(null);

  const fetchClasses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (levelFilter) params.set("level", levelFilter);
      if (query) params.set("q", query);

      const res = await fetch(`/api/classes?${params.toString()}`);
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Sınıflar yüklenemedi.");
        return;
      }
      setClasses(data.classes || []);
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, levelFilter, query]);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);

    try {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          level: form.level,
          description: form.description || null,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Sınıf oluşturulamadı.");
        return;
      }

      addToast("Sınıf başarıyla oluşturuldu.", "success");
      setCreateOpen(false);
      setForm({ name: "", level: "B1", description: "" });
      await fetchClasses();
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setCreating(false);
    }
  };

  const toggleArchive = async (cls: ClassSummaryDTO) => {
    setActionId(cls.id);
    setError(null);
    const nextStatus = cls.status === "active" ? "archived" : "active";

    try {
      const res = await fetch(`/api/classes/${cls.id}`, {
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
      await fetchClasses();
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="space-y-6 py-2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Sınıflarım
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Sınıf oluşturun, öğrencilerinizi yönetin ve seviyeye göre gruplayın.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/teacher/groups">
            <Button variant="outline" size="sm">
              Gruplar
            </Button>
          </Link>
          <Link href="/teacher/invitations">
            <Button variant="outline" size="sm">
              Davetiyeler
            </Button>
          </Link>
          <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Yeni Sınıf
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
                aria-label="Sınıf adına göre ara"
                placeholder="Sınıf adına göre ara..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              <Button type="submit" variant="outline" size="icon" aria-label="Ara">
                <Search className="h-4 w-4" />
              </Button>
            </form>

            <div className="flex gap-2">
              <select
                aria-label="Seviye filtresi"
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value as "" | ClassLevelInput)}
                className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">Tüm seviyeler</option>
                {CLASS_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>

              <select
                aria-label="Durum filtresi"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">Tümü</option>
                <option value="active">Aktif</option>
                <option value="archived">Arşiv</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500">Sınıflar yükleniyor...</div>
          ) : classes.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <BookOpen className="h-10 w-10 text-slate-300 dark:text-slate-600" />
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Henüz sınıf yok. İlk sınıfınızı oluşturarak öğrencilerinizi davet edin.
              </p>
              <Button variant="subtle" size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                Sınıf Oluştur
              </Button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {classes.map((cls) => (
                <div
                  key={cls.id}
                  className="flex flex-col gap-3 rounded-card border border-slate-200/80 p-4 dark:border-slate-800"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold text-slate-900 dark:text-slate-100">
                        {cls.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {CLASS_LEVEL_LABELS[cls.level]}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Badge variant={cls.status === "active" ? "success" : "outline"}>
                        {cls.status === "active" ? "Aktif" : "Arşiv"}
                      </Badge>
                      <Badge variant="default">{cls.level}</Badge>
                    </div>
                  </div>

                  {cls.description && (
                    <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                      {cls.description}
                    </p>
                  )}

                  <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {cls.student_count} öğrenci
                    </span>
                    <span>{cls.teacher_count} öğretmen</span>
                  </div>

                  <div className="mt-auto flex gap-2 pt-1">
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1"
                      onClick={() => router.push(`/teacher/classes/${cls.id}`)}
                    >
                      Yönet
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={cls.status === "active" ? "Sınıfı arşivle" : "Sınıfı geri yükle"}
                      isLoading={actionId === cls.id}
                      onClick={() => toggleArchive(cls)}
                    >
                      {cls.status === "active" ? (
                        <Archive className="h-4 w-4" />
                      ) : (
                        <RotateCcw className="h-4 w-4" />
                      )}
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
        title="Yeni Sınıf Oluştur"
        description="Sınıfınıza bir ad ve CEFR seviyesi verin. Oluşturan öğretmen otomatik atanır."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Sınıf Adı"
            required
            minLength={2}
            maxLength={100}
            placeholder="Örn. B1 Akşam Grubu"
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
          />

          <div>
            <label
              htmlFor="class-level"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Seviye
            </label>
            <select
              id="class-level"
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
              htmlFor="class-description"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Açıklama (isteğe bağlı)
            </label>
            <textarea
              id="class-description"
              rows={3}
              maxLength={2000}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              placeholder="Sınıf hedefleri, ders saatleri..."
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
