"use client";

import * as React from "react";
import {
  BookOpen,
  Check,
  Loader2,
  Plus,
  Shield,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { Badge, Button, Card, CardContent, Input, Modal, useToast } from "@/components/ui";
import { usePlatform } from "@/lib/platform/platform-context";
import { cn } from "@/lib/utils";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

export default function TeacherClassesPage() {
  const { addToast } = useToast();
  const { data, loading, isStaff, isSuperAdmin, refresh } = usePlatform();

  const [classModalOpen, setClassModalOpen] = React.useState(false);
  const [groupModalOpen, setGroupModalOpen] = React.useState(false);

  const [className, setClassName] = React.useState("");
  const [classLevel, setClassLevel] = React.useState<(typeof LEVELS)[number]>("B1");
  const [classDesc, setClassDesc] = React.useState("");
  const [classStudentIds, setClassStudentIds] = React.useState<string[]>([]);
  const [submittingClass, setSubmittingClass] = React.useState(false);

  const [groupName, setGroupName] = React.useState("");
  const [groupMemberIds, setGroupMemberIds] = React.useState<string[]>([]);
  const [submittingGroup, setSubmittingGroup] = React.useState(false);

  const [togglingKey, setTogglingKey] = React.useState<string | null>(null);

  if (loading || !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-brand-500" />
      </div>
    );
  }

  if (!isStaff) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-14 text-center">
          <Shield className="h-10 w-10 text-rose-500" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Yetkisiz Erişim</h1>
          <p className="text-sm text-slate-500">
            Sınıf ve özel grup yönetimi yalnızca öğretmen ve yöneticilere açıktır.
          </p>
        </CardContent>
      </Card>
    );
  }

  const { classes, groups, visibleStudents } = data;

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingClass(true);
    try {
      const res = await fetch("/api/platform/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_class",
          name: className,
          level: classLevel,
          description: classDesc,
          studentIds: classStudentIds,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast(json.error || "Sınıf oluşturulamadı.", "error");
        return;
      }
      addToast("Yeni sınıf başarıyla oluşturuldu.", "success");
      setClassModalOpen(false);
      setClassName("");
      setClassDesc("");
      setClassStudentIds([]);
      await refresh();
    } finally {
      setSubmittingClass(false);
    }
  };

  const handleToggleStudent = async (classId: string, studentId: string, enroll: boolean) => {
    const key = `${classId}:${studentId}`;
    setTogglingKey(key);
    try {
      const res = await fetch("/api/platform/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_student",
          classId,
          studentId,
          enroll,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast(json.error || "Öğrenci güncellenemedi.", "error");
        return;
      }
      addToast(enroll ? "Öğrenci sınıfa eklendi." : "Öğrenci sınıftan çıkarıldı.", "success");
      await refresh();
    } finally {
      setTogglingKey(null);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingGroup(true);
    try {
      const res = await fetch("/api/platform/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_group",
          name: groupName,
          memberIds: groupMemberIds,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast(json.error || "Özel grup oluşturulamadı.", "error");
        return;
      }
      addToast("Özel grup oluşturuldu.", "success");
      setGroupModalOpen(false);
      setGroupName("");
      setGroupMemberIds([]);
      await refresh();
    } finally {
      setSubmittingGroup(false);
    }
  };

  const toggleId = (list: string[], id: string, setter: (v: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Sınıflar & Özel Gruplar
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isSuperAdmin
              ? "SuperAdmin yetkisiyle platformdaki tüm sınıfları, grupları ve öğrencileri yönetebilirsiniz."
              : "Yalnızca kendi sınıflarınızı ve öğrencilerinizi görüntüler ve yönetirsiniz."}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setGroupModalOpen(true)}>
            <Users className="mr-1.5 h-4 w-4" />
            Yeni Özel Grup
          </Button>
          <Button variant="primary" size="sm" onClick={() => setClassModalOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Yeni Sınıf
          </Button>
        </div>
      </div>

      {/* Classes List */}
      <div className="grid gap-4 lg:grid-cols-2">
        {classes.map((cls) => (
          <Card key={cls.id}>
            <CardContent className="space-y-4 p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-brand-600" />
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {cls.name}
                    </h2>
                  </div>
                  {cls.description && (
                    <p className="mt-1 text-xs text-slate-500">{cls.description}</p>
                  )}
                </div>
                <Badge variant="default">{cls.level}</Badge>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Öğrenci Listesi ({cls.studentIds.length})
                </p>
                <div className="space-y-1.5">
                  {visibleStudents.map((st) => {
                    const enrolled = cls.studentIds.includes(st.id);
                    const busy = togglingKey === `${cls.id}:${st.id}`;
                    return (
                      <div
                        key={st.id}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/40"
                      >
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white">{st.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {st.email} • {st.targetLevel}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant={enrolled ? "outline" : "subtle"}
                          disabled={busy}
                          onClick={() => void handleToggleStudent(cls.id, st.id, !enrolled)}
                          className="h-8 gap-1 px-2.5 text-xs"
                        >
                          {enrolled ? (
                            <>
                              <UserMinus className="h-3.5 w-3.5 text-rose-500" />
                              Çıkar
                            </>
                          ) : (
                            <>
                              <UserPlus className="h-3.5 w-3.5 text-emerald-600" />
                              Ekle
                            </>
                          )}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Custom Groups */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Özel Etkinlik Grupları ({groups.length})
              </h2>
              <p className="text-xs text-slate-500">
                Farklı sınıflardaki öğrencileri bir araya getirip ortak etkinlik ve grup sohbeti
                açabilirsiniz.
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((grp) => (
              <div
                key={grp.id}
                className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <p className="font-bold text-slate-900 dark:text-white">{grp.name}</p>
                <p className="mt-1 text-xs text-slate-500">{grp.memberIds.length} üye</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {grp.memberIds.map((mId) => {
                    const st = visibleStudents.find((s) => s.id === mId);
                    return (
                      <Badge key={mId} variant="outline" className="text-[11px]">
                        {st ? st.name : "Üye"}
                      </Badge>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Create Class Modal */}
      <Modal
        isOpen={classModalOpen}
        onClose={() => setClassModalOpen(false)}
        title="Yeni Sınıf Oluştur"
        description="Seviye belirleyin ve başlangıç öğrencilerini seçin."
      >
        <form onSubmit={handleCreateClass} className="space-y-4">
          <Input
            label="Sınıf Adı"
            required
            placeholder="Örn: B2 IELTS Hazırlık"
            value={className}
            onChange={(e) => setClassName(e.target.value)}
          />
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              CEFR Seviyesi
            </label>
            <select
              value={classLevel}
              onChange={(e) => setClassLevel(e.target.value as (typeof LEVELS)[number])}
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Açıklama (isteğe bağlı)"
            placeholder="Ders günleri veya hedef..."
            value={classDesc}
            onChange={(e) => setClassDesc(e.target.value)}
          />
          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Başlangıç Öğrencileri ({classStudentIds.length} seçili)
            </p>
            <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2 dark:border-slate-700">
              {visibleStudents.map((st) => {
                const selected = classStudentIds.includes(st.id);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => toggleId(classStudentIds, st.id, setClassStudentIds)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition",
                      selected
                        ? "bg-brand-50 font-semibold text-brand-700 dark:bg-brand-950/50 dark:text-brand-300"
                        : "hover:bg-slate-50 dark:hover:bg-slate-800"
                    )}
                  >
                    <span>
                      {st.name} ({st.targetLevel})
                    </span>
                    {selected && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setClassModalOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit" variant="primary" isLoading={submittingClass}>
              Sınıfı Oluştur
            </Button>
          </div>
        </form>
      </Modal>

      {/* Create Group Modal */}
      <Modal
        isOpen={groupModalOpen}
        onClose={() => setGroupModalOpen(false)}
        title="Yeni Özel Grup Oluştur"
        description="Farklı sınıflardan öğrencileri ortak etkinlik ve sohbet için gruplayın."
      >
        <form onSubmit={handleCreateGroup} className="space-y-4">
          <Input
            label="Grup Adı"
            required
            placeholder="Örn: Hafta Sonu Film Kulübü"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
          />
          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Üye Seçimi ({groupMemberIds.length} seçili)
            </p>
            <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2 dark:border-slate-700">
              {visibleStudents.map((st) => {
                const selected = groupMemberIds.includes(st.id);
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => toggleId(groupMemberIds, st.id, setGroupMemberIds)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition",
                      selected
                        ? "bg-brand-50 font-semibold text-brand-700 dark:bg-brand-950/50 dark:text-brand-300"
                        : "hover:bg-slate-50 dark:hover:bg-slate-800"
                    )}
                  >
                    <span>
                      {st.name} ({st.email})
                    </span>
                    {selected && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setGroupModalOpen(false)}>
              Vazgeç
            </Button>
            <Button type="submit" variant="primary" isLoading={submittingGroup}>
              Grubu Oluştur
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
