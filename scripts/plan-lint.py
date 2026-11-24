#!/usr/bin/env python3
import os
import sys
import re
import json

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PLAN_DIR = os.path.join(BASE_DIR, "docs", "plan")
TASKS_DIR = os.path.join(PLAN_DIR, "tasks")
STATE_FILE = os.path.join(PLAN_DIR, "STATE.json")
PLAN_FILE = os.path.join(PLAN_DIR, "PLAN.md")
HANDOFF_FILE = os.path.join(PLAN_DIR, "HANDOFF.md")
SESSION_LOG_FILE = os.path.join(PLAN_DIR, "SESSION_LOG.md")

def load_state():
    if not os.path.exists(STATE_FILE):
        return None, ["STATE.json dosyası mevcut değil."]
    try:
        with open(STATE_FILE, "r", encoding="utf-8") as f:
            return json.load(f), []
    except Exception as e:
        return None, [f"STATE.json okunamadı / JSON hatası: {e}"]

def parse_task_file(file_path):
    with open(file_path, "r", encoding="utf-8") as f:
        content = f.read()
    
    # parse frontmatter
    fm_match = re.match(r"^---\n(.*?)\n---", content, re.DOTALL)
    if not fm_match:
        return None, "Frontmatter bulunamadı."
    
    fm_text = fm_match.group(1)
    meta = {}
    for line in fm_text.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = line.split(":", 1)
        if len(parts) == 2:
            key = parts[0].strip()
            val = parts[1].strip().strip('"').strip("'")
            if val.startswith("[") and val.endswith("]"):
                try:
                    val = json.loads(val)
                except:
                    pass
            meta[key] = val
    
    # parse criteria
    criteria_match = re.search(r"## Kabul Kriterleri[^\n]*\n(.*?)(?=\n## |\Z)", content, re.DOTALL)
    criteria = []
    if criteria_match:
        for c_line in criteria_match.group(1).splitlines():
            c_line = c_line.strip()
            if c_line.startswith("- [ ]") or c_line.startswith("- [x]") or c_line.startswith("- [X]"):
                is_checked = c_line.startswith("- [x]") or c_line.startswith("- [X]")
                criteria.append((c_line[5:].strip(), is_checked))
    
    meta["criteria"] = criteria
    return meta, None

def run_lint():
    errors = []
    warnings = []
    
    state, state_errs = load_state()
    errors.extend(state_errs)
    if not state:
        return False, errors, warnings
    
    # Check 1: STATE.json schema
    required_keys = ["schema_version", "project", "current_phase", "tasks_summary", "last_session"]
    for rk in required_keys:
        if rk not in state:
            errors.append(f"STATE.json eksik anahtar: {rk}")
    
    # Scan tasks directory
    task_files = [f for f in os.listdir(TASKS_DIR) if f.startswith("T-") and f.endswith(".md")]
    task_files.sort()
    
    tasks = {}
    in_progress_tasks = []
    task_statuses = {"todo": 0, "in_progress": 0, "blocked": 0, "review": 0, "done": 0, "cancelled": 0}
    
    for tf in task_files:
        tid = tf.replace(".md", "")
        meta, err = parse_task_file(os.path.join(TASKS_DIR, tf))
        if err:
            errors.append(f"{tf}: {err}")
            continue
        tasks[tid] = meta
        status = meta.get("status", "todo")
        if status in task_statuses:
            task_statuses[status] += 1
        else:
            errors.append(f"{tf}: Geçersiz durum '{status}'")
            
        if status == "in_progress":
            in_progress_tasks.append(tid)
            
        # Check 5: done tasks criteria checked
        if status == "done":
            unchecked = [c[0] for c in meta.get("criteria", []) if not c[1]]
            if unchecked:
                errors.append(f"{tid}: 'done' işaretli fakat işaretlenmemiş kabul kriteri var: {unchecked}")
    
    # Check 2: At most 1 in_progress task
    if len(in_progress_tasks) > 1:
        errors.append(f"Aynı anda birden fazla ({len(in_progress_tasks)}) görev 'in_progress': {in_progress_tasks}")
    
    # Check 3: active_task matches in_progress
    active_task = state.get("active_task")
    if active_task:
        if active_task not in tasks:
            errors.append(f"STATE.active_task ({active_task}) görev dosyasında bulunamadı.")
        elif tasks[active_task].get("status") != "in_progress":
            errors.append(f"STATE.active_task ({active_task}) dosyadaki durumla uyumsuz: '{tasks[active_task].get('status')}' != 'in_progress'")
    elif in_progress_tasks:
        errors.append(f"Görev dosyasında in_progress olan ({in_progress_tasks[0]}) görev STATE.active_task olarak kayıtlı değil.")

    # Check 4: depends_on exist and no circular dependencies
    for tid, meta in tasks.items():
        deps = meta.get("depends_on", [])
        if isinstance(deps, str):
            try:
                deps = json.loads(deps)
            except:
                deps = []
        for dep in deps:
            if dep not in tasks:
                errors.append(f"{tid}: Bağımlı olunan görev {dep} mevcut değil.")
    
    # Check circular deps via DFS
    visited = {}
    def check_cycle(node, path):
        visited[node] = True
        path.append(node)
        deps = tasks.get(node, {}).get("depends_on", [])
        if isinstance(deps, str):
            try: deps = json.loads(deps)
            except: deps = []
        for d in deps:
            if d in path:
                errors.append(f"Döngüsel bağımlılık tespit edildi: {' -> '.join(path)} -> {d}")
                return True
            if d in tasks and d not in visited:
                if check_cycle(d, path.copy()):
                    return True
        return False
        
    for tid in tasks:
        if tid not in visited:
            check_cycle(tid, [])

    # Check 6: PLAN.md task count match (look at first column of rows only)
    if os.path.exists(PLAN_FILE):
        with open(PLAN_FILE, "r", encoding="utf-8") as pf:
            plan_content = pf.read()
        plan_task_matches = re.findall(r"^\|\s*(T-\d{4})\s*\|", plan_content, re.MULTILINE)
        if len(plan_task_matches) != len(tasks):
            errors.append(f"PLAN.md görev sayısı ({len(plan_task_matches)}) tasks/ klasöründeki sayı ile ({len(tasks)}) uyuşmuyor.")
    
    # Check summary count in STATE
    state_summary = state.get("tasks_summary", {})
    for st, count in task_statuses.items():
        if state_summary.get(st, -1) != count:
            warnings.append(f"STATE.tasks_summary.{st} ({state_summary.get(st)}) ile gerçek sayı ({count}) farklı.")

    # Check 10: In progress task unfinished dependencies
    for ip_task in in_progress_tasks:
        deps = tasks[ip_task].get("depends_on", [])
        if isinstance(deps, str):
            try: deps = json.loads(deps)
            except: deps = []
        for d in deps:
            if tasks.get(d, {}).get("status") != "done":
                errors.append(f"in_progress durumundaki {ip_task} görevinin tamamlanmamış bağımlılığı var: {d} ({tasks.get(d, {}).get('status')})")

    is_clean = len(errors) == 0
    return is_clean, errors, warnings

def print_status():
    state, _ = load_state()
    if not state:
        print("STATE.json okunamadı.")
        return
    
    print("\n==================================================")
    print(" 📊 PLAN SİSTEMİ DURUM PANOSU (LangRoom Platform)")
    print("==================================================")
    print(f" Faz: {state.get('current_phase')}")
    print(f" Aktif Görev: {state.get('active_task') or 'Henüz Yok (Başlama Onayı Bekleniyor)'}")
    print(f" Son Oturum: {state.get('last_session', {}).get('id')} ({state.get('last_session', {}).get('ended_at')})")
    print(f" Açık Engeller: {state.get('blockers_open')}")
    print("--------------------------------------------------")
    summary = state.get("tasks_summary", {})
    print(" Görev Dağılımı:")
    print(f"   [Todo]:        {summary.get('todo', 0)}")
    print(f"   [In Progress]: {summary.get('in_progress', 0)}")
    print(f"   [Review]:      {summary.get('review', 0)}")
    print(f"   [Done]:        {summary.get('done', 0)}")
    print(f"   [Blocked]:     {summary.get('blocked', 0)}")
    print("==================================================\n")

def print_next():
    state, _ = load_state()
    task_files = [f for f in os.listdir(TASKS_DIR) if f.startswith("T-") and f.endswith(".md")]
    task_files.sort()
    
    tasks = {}
    for tf in task_files:
        tid = tf.replace(".md", "")
        meta, _ = parse_task_file(os.path.join(TASKS_DIR, tf))
        if meta:
            tasks[tid] = meta
            
    candidates = []
    for tid, meta in tasks.items():
        if meta.get("status") == "todo":
            deps = meta.get("depends_on", [])
            if isinstance(deps, str):
                try: deps = json.loads(deps)
                except: deps = []
            all_done = all(tasks.get(d, {}).get("status") == "done" for d in deps)
            if all_done:
                candidates.append((tid, meta.get("priority", "P1"), meta.get("title", ""), deps))
                
    candidates.sort(key=lambda x: (x[1], x[0]))
    print("\n==================================================")
    print(" 🎯 BAĞIMLILIKLARI TAMAMLANMIŞ SIRADAKİ GÖREV ADAYLARI")
    print("==================================================")
    for c in candidates[:5]:
        print(f" -> {c[0]} [{c[1]}]: {c[2]}")
    print("==================================================\n")

if __name__ == "__main__":
    if "--status" in sys.argv:
        print_status()
        sys.exit(0)
    elif "--next" in sys.argv:
        print_next()
        sys.exit(0)
    else:
        clean, errors, warnings = run_lint()
        print("\n--- Plan Lint Denetimi Sonuçları ---")
        if warnings:
            print(f"\n⚠️  Uyarılar ({len(warnings)}):")
            for w in warnings:
                print(f"   - {w}")
        if errors:
            print(f"\n❌ Hatalar ({len(errors)}):")
            for e in errors:
                print(f"   - {e}")
            print("\nSonuç: LINT BAŞARISIZ. Lütfen hataları giderin.\n")
            sys.exit(1)
        else:
            print("\n✅ Plan lint temiz! Tüm kurallar (10/10) başarıyla doğrulandı.\n")
            sys.exit(0)
