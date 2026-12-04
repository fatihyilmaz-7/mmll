"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search, ShieldCheck } from "lucide-react";
import { Badge, Button, Card, CardContent, Input, useToast } from "@/components/ui";
import type { AdminUserDTO } from "@/lib/users/types";
import type { UserRole } from "@/types/database.types";

type BulkAction = "ASSIGN_ROLE" | "REMOVE_ROLE" | "SUSPEND" | "ACTIVATE";

const ROLE_OPTIONS: { value: "" | UserRole; label: string }[] = [
  { value: "", label: "Tüm roller" },
  { value: "STUDENT", label: "Öğrenci" },
  { value: "TEACHER", label: "Öğretmen" },
  { value: "SUPER_ADMIN", label: "Yönetici" },
];

const ROLE_LABELS: Record<UserRole, string> = {
  STUDENT: "Öğrenci",
  TEACHER: "Öğretmen",
  SUPER_ADMIN: "Yönetici",
};

const STATUS_LABELS: Record<AdminUserDTO["status"], string> = {
  active: "Aktif",
  pending: "Beklemede",
  frozen: "Donduruldu",
  suspended: "Askıda",
};

const PAGE_SIZE = 25;

export default function AdminUsersPage() {
  const { addToast } = useToast();

  const [users, setUsers] = useState<AdminUserDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [roleFilter, setRoleFilter] = useState<"" | UserRole>("");
  const [statusFilter, setStatusFilter] = useState<"" | AdminUserDTO["status"]>("");
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkAction, setBulkAction] = useState<BulkAction>("SUSPEND");
  const [bulkRole, setBulkRole] = useState<UserRole>("STUDENT");
  const [applying, setApplying] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
      if (roleFilter) params.set("role", roleFilter);
      if (statusFilter) params.set("status", statusFilter);
      if (query) params.set("q", query);

      const res = await fetch(`/api/admin/users?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Kullanıcılar yüklenemedi.");
        return;
      }
      setUsers(data.users || []);
      setTotal(data.total || 0);
      setSelected(new Set());
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setLoading(false);
    }
  }, [roleFilter, statusFilter, query, offset]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const allSelected = useMemo(
    () => users.length > 0 && users.every((user) => selected.has(user.id)),
    [users, selected]
  );

  const toggleAll = () => {
    if (allSelected) {
      setSelected(new Set());
    } else {
      setSelected(new Set(users.map((user) => user.id)));
    }
  };

  const toggleOne = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const applyBulk = async () => {
    if (selected.size === 0) return;
    setApplying(true);
    setError(null);

    try {
      const isRoleAction = bulkAction === "ASSIGN_ROLE" || bulkAction === "REMOVE_ROLE";
      const res = await fetch("/api/admin/users/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userIds: Array.from(selected),
          action: bulkAction,
          ...(isRoleAction ? { role: bulkRole } : {}),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Toplu işlem başarısız.");
        return;
      }

      addToast(`İşlem tamamlandı: ${data.succeeded} başarılı, ${data.failed} hatalı.`, "success");
      const failures = (data.results || []).filter(
        (item: { success: boolean; error?: string }) => !item.success
      );
      if (failures.length > 0) {
        setError(failures.map((item: { error?: string }) => item.error).join(" • "));
      }
      await fetchUsers();
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="space-y-6 py-2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Kullanıcı Yönetimi
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Kullanıcıları arayın, toplu rol ve durum işlemleri uygulayın.
          </p>
        </div>
        <Link href="/admin/permissions">
          <Button variant="outline" size="sm">
            <ShieldCheck className="mr-1.5 h-4 w-4" />
            İzin Profilleri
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

      <Card>
        <CardContent className="space-y-4 pt-4">
          <div className="flex flex-col gap-2 lg:flex-row">
            <form
              className="flex flex-1 gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setOffset(0);
                setQuery(searchInput.trim());
              }}
            >
              <Input
                aria-label="Kullanıcı ara"
                placeholder="E-posta veya isim ile ara..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              <Button type="submit" variant="outline" size="icon" aria-label="Ara">
                <Search className="h-4 w-4" />
              </Button>
            </form>

            <div className="flex gap-2">
              <select
                aria-label="Rol filtresi"
                value={roleFilter}
                onChange={(e) => {
                  setOffset(0);
                  setRoleFilter(e.target.value as "" | UserRole);
                }}
                className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Durum filtresi"
                value={statusFilter}
                onChange={(e) => {
                  setOffset(0);
                  setStatusFilter(e.target.value as "" | AdminUserDTO["status"]);
                }}
                className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">Tüm durumlar</option>
                <option value="active">Aktif</option>
                <option value="pending">Beklemede</option>
                <option value="suspended">Askıda</option>
              </select>
            </div>
          </div>

          {selected.size > 0 && (
            <div className="flex flex-col gap-2 rounded-xl bg-primary-50 p-3 dark:bg-primary-950/30 sm:flex-row sm:items-center">
              <span className="text-sm font-medium text-primary-800 dark:text-primary-200">
                {selected.size} kullanıcı seçildi
              </span>
              <div className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
                <select
                  aria-label="Toplu işlem"
                  value={bulkAction}
                  onChange={(e) => setBulkAction(e.target.value as BulkAction)}
                  className="h-9 rounded-xl border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="SUSPEND">Askıya al</option>
                  <option value="ACTIVATE">Aktifleştir</option>
                  <option value="ASSIGN_ROLE">Rol ata</option>
                  <option value="REMOVE_ROLE">Rol kaldır</option>
                </select>

                {(bulkAction === "ASSIGN_ROLE" || bulkAction === "REMOVE_ROLE") && (
                  <select
                    aria-label="İşlem rolü"
                    value={bulkRole}
                    onChange={(e) => setBulkRole(e.target.value as UserRole)}
                    className="h-9 rounded-xl border border-slate-300 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="STUDENT">Öğrenci</option>
                    <option value="TEACHER">Öğretmen</option>
                    <option value="SUPER_ADMIN">Yönetici</option>
                  </select>
                )}

                <Button size="sm" variant="primary" isLoading={applying} onClick={applyBulk}>
                  Uygula
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                  Seçimi temizle
                </Button>
              </div>
            </div>
          )}

          {loading ? (
            <div className="py-10 text-center text-sm text-slate-500">Kullanıcılar yükleniyor...</div>
          ) : users.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Filtrelere uygun kullanıcı bulunamadı.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                    <th className="w-10 py-2">
                      <input
                        type="checkbox"
                        aria-label="Sayfadaki tüm kullanıcıları seç"
                        checked={allSelected}
                        onChange={toggleAll}
                      />
                    </th>
                    <th className="py-2 font-medium">Kullanıcı</th>
                    <th className="py-2 font-medium">Roller</th>
                    <th className="py-2 font-medium">Durum</th>
                    <th className="py-2 font-medium">Son Görülme</th>
                    <th className="py-2 font-medium">İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-slate-800">
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td className="py-3">
                        <input
                          type="checkbox"
                          aria-label={`${user.display_name} kullanıcısını seç`}
                          checked={selected.has(user.id)}
                          onChange={() => toggleOne(user.id)}
                        />
                      </td>
                      <td className="py-3">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {user.display_name}
                        </p>
                        <p className="text-xs text-slate-500">{user.email}</p>
                      </td>
                      <td className="py-3">
                        <div className="flex flex-wrap gap-1">
                          {user.roles.map((role) => (
                            <Badge key={role} variant={role === "SUPER_ADMIN" ? "warning" : "default"}>
                              {ROLE_LABELS[role]}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="py-3">
                        <Badge
                          variant={
                            user.status === "active"
                              ? "success"
                              : user.status === "suspended"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {STATUS_LABELS[user.status]}
                        </Badge>
                      </td>
                      <td className="py-3 text-xs text-slate-500">
                        {user.last_seen_at
                          ? new Date(user.last_seen_at).toLocaleDateString("tr-TR")
                          : "—"}
                      </td>
                      <td className="py-3">
                        {user.roles.includes("TEACHER") && (
                          <Link href={`/admin/permissions?teacher=${user.id}`}>
                            <Button variant="outline" size="sm">
                              İzinler
                            </Button>
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
            <span>
              Toplam {total} kullanıcı · Sayfa {Math.floor(offset / PAGE_SIZE) + 1}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
              >
                <ChevronLeft className="h-4 w-4" />
                Önceki
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={offset + PAGE_SIZE >= total}
                onClick={() => setOffset(offset + PAGE_SIZE)}
              >
                Sonraki
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
