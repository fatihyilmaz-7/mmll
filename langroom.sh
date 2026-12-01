#!/usr/bin/env bash
# ==============================================================================
# LangRoom Platform Yönetim Betiği (Kurulum · Başlat · Durdur · Durum · Kontrol)
# Kullanım: ./langroom.sh [komut] [seçenekler]
# ==============================================================================

set -euo pipefail

# Proje kök dizini
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Homebrew ve NVM yollarını otomatik algıla (macOS / Linux)
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"
if [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  # shellcheck disable=SC1091
  source "$HOME/.nvm/nvm.sh" >/dev/null 2>&1 || true
fi

# Ayarlar
PORT="${PORT:-3000}"
RUNTIME_DIR="$SCRIPT_DIR/.langroom"
PID_FILE="$RUNTIME_DIR/app.pid"
LOG_FILE="$RUNTIME_DIR/app.log"
ENV_FILE="$SCRIPT_DIR/.env.local"
ENV_EXAMPLE="$SCRIPT_DIR/.env.example"

# Renkler
if [[ -t 1 ]]; then
  RED=$'\033[0;31m'
  GREEN=$'\033[0;32m'
  YELLOW=$'\033[1;33m'
  BLUE=$'\033[0;34m'
  CYAN=$'\033[0;36m'
  BOLD=$'\033[1m'
  RESET=$'\033[0m'
else
  RED=''; GREEN=''; YELLOW=''; BLUE=''; CYAN=''; BOLD=''; RESET=''
fi

info()    { echo -e "${BLUE}[BİLGİ]${RESET} $*"; }
success() { echo -e "${GREEN}[TAMAM]${RESET} $*"; }
warn()    { echo -e "${YELLOW}[UYARI]${RESET} $*"; }
err()     { echo -e "${RED}[HATA]${RESET} $*" >&2; }

ensure_runtime_dir() {
  mkdir -p "$RUNTIME_DIR"
}

has_cmd() {
  command -v "$1" >/dev/null 2>&1
}

docker_compose_cmd() {
  if has_cmd docker && docker compose version >/dev/null 2>&1; then
    echo "docker compose"
  elif has_cmd docker-compose; then
    echo "docker-compose"
  else
    echo ""
  fi
}

is_app_running() {
  if [[ -f "$PID_FILE" ]]; then
    local pid
    pid="$(cat "$PID_FILE" 2>/dev/null || true)"
    if [[ -n "$pid" ]] && kill -0 "$pid" >/dev/null 2>&1; then
      return 0
    fi
  fi
  return 1
}

port_in_use_pid() {
  if has_cmd lsof; then
    lsof -tiTCP:"$PORT" -sTCP:LISTEN 2>/dev/null | head -n 1 || true
  fi
}

# ==============================================================================
# 1. KURULUM / BİLEŞEN İNDİRME (install / setup)
# ==============================================================================
cmd_install() {
  local with_db=false
  for arg in "$@"; do
    [[ "$arg" == "--with-db" ]] && with_db=true
  done

  echo -e "\n${BOLD}${CYAN}=== LangRoom Bileşen Kurulumu ===${RESET}\n"

  # 1) Node.js & npm kontrolü / kurulumu
  if ! has_cmd node || ! has_cmd npm; then
    warn "Node.js veya npm bulunamadı."
    if [[ "$(uname -s)" == "Darwin" ]] && has_cmd brew; then
      info "Homebrew ile Node.js kuruluyor..."
      brew install node
    elif [[ "$(uname -s)" == "Linux" ]] && has_cmd apt-get; then
      warn "Linux tespit edildi. Node.js 20+ kurmak için aşağıdaki komutu çalıştırabilirsiniz:"
      echo "  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt-get install -y nodejs"
      exit 1
    else
      err "Node.js 20+ yüklü değil. Lütfen https://nodejs.org adresinden kurun ve tekrar deneyin."
      exit 1
    fi
  fi

  local node_ver
  node_ver="$(node -v)"
  local node_major
  node_major="$(echo "$node_ver" | sed -E 's/^v([0-9]+).*/\1/')"
  if (( node_major < 18 )); then
    err "Node.js sürümü çok eski ($node_ver). En az Node.js 18+ (önerilen 20+) gereklidir."
    exit 1
  fi
  success "Node.js hazır: $node_ver · npm $(npm -v)"

  # 2) npm bağımlılıklarını indir
  info "NPM paketleri indiriliyor (npm install)..."
  npm install
  success "Tüm Node.js bağımlılıkları kuruldu."

  # 3) .env.local oluşturma
  if [[ ! -f "$ENV_FILE" ]]; then
    if [[ -f "$ENV_EXAMPLE" ]]; then
      cp "$ENV_EXAMPLE" "$ENV_FILE"
      success ".env.local dosyası .env.example şablonundan oluşturuldu."
      warn "Canlı Supabase / LiveKit anahtarlarınızı .env.local içinde güncelleyebilirsiniz."
    else
      warn ".env.example bulunamadı; .env.local atlandı."
    fi
  else
    info ".env.local zaten mevcut (korundu)."
  fi

  # 4) Opsiyonel Docker görüntüleri (yerel Supabase yığını)
  if [[ "$with_db" == true ]]; then
    local dc
    dc="$(docker_compose_cmd)"
    if [[ -n "$dc" ]]; then
      info "Yerel Supabase Docker imajları indiriliyor..."
      # shellcheck disable=SC2086
      $dc pull
      success "Docker imajları indirildi."
    else
      warn "Docker bulunamadı. Yerel veritabanı olmadan demo/cloud modda çalışabilirsiniz."
    fi
  fi

  echo ""
  success "Kurulum tamamlandı! Başlatmak için: ${BOLD}./langroom.sh start${RESET}"
}

# ==============================================================================
# 2. BAŞLAT (start)
# ==============================================================================
cmd_start() {
  local mode="dev"
  local with_db=false

  for arg in "$@"; do
    case "$arg" in
      --prod) mode="prod" ;;
      --with-db) with_db=true ;;
    esac
  done

  ensure_runtime_dir

  if ! has_cmd node || ! has_cmd npm; then
    err "Node.js yüklü değil. Önce './langroom.sh install' çalıştırın."
    exit 1
  fi

  # node_modules yoksa otomatik kur
  if [[ ! -d "$SCRIPT_DIR/node_modules" ]]; then
    warn "node_modules bulunamadı, otomatik kurulum başlatılıyor..."
    cmd_install
  fi

  # .env.local yoksa oluştur
  if [[ ! -f "$ENV_FILE" && -f "$ENV_EXAMPLE" ]]; then
    cp "$ENV_EXAMPLE" "$ENV_FILE"
    info ".env.local oluşturuldu."
  fi

  # Yerel Docker Supabase isteği
  if [[ "$with_db" == true ]]; then
    local dc
    dc="$(docker_compose_cmd)"
    if [[ -n "$dc" ]]; then
      info "Yerel Supabase Docker servisleri başlatılıyor..."
      # shellcheck disable=SC2086
      $dc up -d
      success "Supabase yerel servisleri ayağa kaldırıldı (DB: 54322 · Studio: 54323 · Mail: 9000)."
    else
      warn "Docker bulunamadı; yerel veritabanı atlandı."
    fi
  fi

  # Zaten çalışıyor mu?
  if is_app_running; then
    local existing_pid
    existing_pid="$(cat "$PID_FILE")"
    warn "LangRoom zaten çalışıyor (PID: $existing_pid · http://localhost:$PORT)."
    return 0
  fi

  local busy_pid
  busy_pid="$(port_in_use_pid)"
  if [[ -n "$busy_pid" ]]; then
    err "Port $PORT şu an başka bir süreç tarafından kullanılıyor (PID: $busy_pid)."
    err "Durdurmak için './langroom.sh stop' çalıştırın veya farklı port verin: PORT=3001 ./langroom.sh start"
    exit 1
  fi

  # Prod modunda build yoksa derle
  if [[ "$mode" == "prod" ]]; then
    info "Production build oluşturuluyor (npm run build)..."
    npm run build
    info "LangRoom production sunucusu başlatılıyor (PORT=$PORT)..."
    nohup env PORT="$PORT" npm run start >"$LOG_FILE" 2>&1 &
  else
    info "LangRoom geliştirme sunucusu başlatılıyor (PORT=$PORT)..."
    nohup env PORT="$PORT" npm run dev -- -p "$PORT" >"$LOG_FILE" 2>&1 &
  fi

  local app_pid=$!
  echo "$app_pid" > "$PID_FILE"

  # Hazır olmasını bekle (maks. 25 sn)
  info "Sunucunun hazır olması bekleniyor..."
  local ready=false
  for _ in $(seq 1 25); do
    if ! kill -0 "$app_pid" >/dev/null 2>&1; then
      err "Sunucu başlatılırken beklenmedik şekilde kapandı. Son loglar:"
      tail -n 25 "$LOG_FILE" >&2 || true
      rm -f "$PID_FILE"
      exit 1
    fi
    if has_cmd curl && curl -fsS "http://localhost:$PORT" >/dev/null 2>&1; then
      ready=true
      break
    fi
    sleep 1
  done

  echo ""
  if [[ "$ready" == true ]]; then
    success "LangRoom hazır ve çalışıyor!"
  else
    warn "Sunucu başlatıldı (PID: $app_pid), ilk derleme devam ediyor olabilir."
  fi
  echo -e "  ${BOLD}Uygulama:${RESET}   http://localhost:$PORT"
  echo -e "  ${BOLD}Log dosyası:${RESET} $LOG_FILE"
  echo -e "  ${BOLD}Durdurmak:${RESET}  ./langroom.sh stop"
}

# ==============================================================================
# 3. DURDUR (stop)
# ==============================================================================
cmd_stop() {
  local with_db=false
  for arg in "$@"; do
    [[ "$arg" == "--with-db" || "$arg" == "--all" ]] && with_db=true
  done

  local stopped_any=false

  # PID dosyası üzerinden durdur
  if [[ -f "$PID_FILE" ]]; then
    local pid
    pid="$(cat "$PID_FILE" 2>/dev/null || true)"
    if [[ -n "$pid" ]] && kill -0 "$pid" >/dev/null 2>&1; then
      info "LangRoom sunucusu durduruluyor (PID: $pid)..."
      # Alt süreçleri de temizle (next-server vb.)
      if has_cmd pkill; then
        pkill -TERM -P "$pid" >/dev/null 2>&1 || true
      fi
      kill -TERM "$pid" >/dev/null 2>&1 || true

      for _ in $(seq 1 10); do
        if ! kill -0 "$pid" >/dev/null 2>&1; then
          break
        fi
        sleep 0.5
      done

      if kill -0 "$pid" >/dev/null 2>&1; then
        kill -KILL "$pid" >/dev/null 2>&1 || true
      fi
      stopped_any=true
      success "LangRoom sunucusu durduruldu."
    fi
    rm -f "$PID_FILE"
  fi

  # Port hâlâ dinleniyorsa temizle
  local port_pid
  port_pid="$(port_in_use_pid)"
  if [[ -n "$port_pid" ]]; then
    info "Port $PORT üzerindeki süreç durduruluyor (PID: $port_pid)..."
    kill -TERM "$port_pid" >/dev/null 2>&1 || true
    sleep 1
    if kill -0 "$port_pid" >/dev/null 2>&1; then
      kill -KILL "$port_pid" >/dev/null 2>&1 || true
    fi
    stopped_any=true
    success "Port $PORT serbest bırakıldı."
  fi

  if [[ "$stopped_any" == false ]]; then
    info "Çalışan bir LangRoom uygulama sunucusu bulunamadı."
  fi

  # Docker servislerini durdur
  if [[ "$with_db" == true ]]; then
    local dc
    dc="$(docker_compose_cmd)"
    if [[ -n "$dc" ]]; then
      info "Yerel Supabase Docker servisleri durduruluyor..."
      # shellcheck disable=SC2086
      $dc down
      success "Docker servisleri durduruldu."
    fi
  fi
}

# ==============================================================================
# 4. YENİDEN BAŞLAT (restart)
# ==============================================================================
cmd_restart() {
  cmd_stop "$@"
  cmd_start "$@"
}

# ==============================================================================
# 5. DURUM (status)
# ==============================================================================
cmd_status() {
  echo -e "\n${BOLD}${CYAN}=== LangRoom Sistem Durumu ===${RESET}"
  if is_app_running; then
    echo -e "  Uygulama:     ${GREEN}ÇALIŞIYOR${RESET} (PID: $(cat "$PID_FILE") · http://localhost:$PORT)"
  else
    local port_pid
    port_pid="$(port_in_use_pid)"
    if [[ -n "$port_pid" ]]; then
      echo -e "  Uygulama:     ${YELLOW}PORT $PORT KULLANIMDA${RESET} (Harici PID: $port_pid)"
    else
      echo -e "  Uygulama:     ${RED}DURDU${RESET}"
    fi
  fi

  echo -e "  Node / npm:   $(has_cmd node && node -v || echo 'YOK') / $(has_cmd npm && npm -v || echo 'YOK')"
  echo -e "  node_modules: $([[ -d "$SCRIPT_DIR/node_modules" ]] && echo "${GREEN}Mevcut${RESET}" || echo "${RED}Eksik${RESET}")"
  echo -e "  .env.local:   $([[ -f "$ENV_FILE" ]] && echo "${GREEN}Mevcut${RESET}" || echo "${YELLOW}Yok${RESET}")"

  local dc
  dc="$(docker_compose_cmd)"
  if [[ -n "$dc" ]]; then
    local running_ct
    # shellcheck disable=SC2086
    running_ct="$($dc ps --status running --services 2>/dev/null | wc -l | tr -d ' ')"
    echo -e "  Docker DB:    ${running_ct} çalışan servis"
  else
    echo -e "  Docker DB:    Docker kurulu değil"
  fi
  echo ""
}

# ==============================================================================
# 6. LOGLAR (logs)
# ==============================================================================
cmd_logs() {
  if [[ ! -f "$LOG_FILE" ]]; then
    warn "Henüz log dosyası oluşmamış ($LOG_FILE)."
    return 0
  fi
  if [[ "${1:-}" == "-f" || "${1:-}" == "--follow" ]]; then
    tail -f "$LOG_FILE"
  else
    tail -n 60 "$LOG_FILE"
  fi
}

# ==============================================================================
# 7. KALİTE & GÜVENLİK KONTROLLERİ (check)
# ==============================================================================
cmd_check() {
  info "TypeScript, ESLint, RLS ve OWASP Güvenlik kontrolleri çalıştırılıyor..."
  npm run typecheck
  npm run lint
  npm run verify:rls
  npm run security:scan
  success "Tüm kalite ve güvenlik kontrolleri yeşil geçti!"
}

# ==============================================================================
# 8. VERİTABANI MİGRASYONLARI (db-migrate)
# ==============================================================================
cmd_db_migrate() {
  if ! has_cmd docker; then
    err "Docker yüklü değil."
    exit 1
  fi
  if ! docker ps --format '{{.Names}}' | grep -q '^langroom-db$'; then
    err "'langroom-db' konteyneri çalışmıyor. Önce './langroom.sh start --with-db' çalıştırın."
    exit 1
  fi
  info "SQL migration dosyaları uygulanıyor..."
  for sql_file in "$SCRIPT_DIR"/supabase/migrations/*.sql; do
    info "  → $(basename "$sql_file")"
    docker exec -i langroom-db psql -U postgres -d postgres -v ON_ERROR_STOP=0 < "$sql_file" >/dev/null
  done
  if [[ -f "$SCRIPT_DIR/supabase/seed_pilot.sql" ]]; then
    info "  → seed_pilot.sql"
    docker exec -i langroom-db psql -U postgres -d postgres -v ON_ERROR_STOP=0 < "$SCRIPT_DIR/supabase/seed_pilot.sql" >/dev/null
  fi
  success "Migration ve pilot seed işlemi tamamlandı!"
}

# ==============================================================================
# YARDIM & İNTERAKTİF MENÜ
# ==============================================================================
cmd_help() {
  cat <<EOF
${BOLD}LangRoom Yönetim Betiği${RESET}

${BOLD}Kullanım:${RESET}
  ./langroom.sh <komut> [seçenekler]

${BOLD}Komutlar:${RESET}
  install [--with-db]        Node/npm kontrolü, paket indirme, .env.local oluşturma
  start [--prod] [--with-db] Uygulamayı başlat (varsayılan: dev mod, PORT=$PORT)
  stop [--with-db]           Uygulamayı (ve opsiyonel Docker servislerini) durdur
  restart [--prod]           Uygulamayı yeniden başlat
  status                     Sunucu, bağımlılık ve Docker durumunu göster
  logs [-f]                  Son logları göster (-f ile canlı takip et)
  check                      typecheck + lint + verify:rls + security:scan çalıştır
  db-migrate                 Yerel Docker PostgreSQL'e tüm SQL migration'ları uygula
  help                       Bu yardım ekranını göster

${BOLD}Örnekler:${RESET}
  ./langroom.sh install
  ./langroom.sh start
  ./langroom.sh start --prod
  ./langroom.sh start --with-db
  ./langroom.sh stop --with-db
  PORT=3001 ./langroom.sh start
EOF
}

interactive_menu() {
  echo -e "\n${BOLD}${CYAN}=== LangRoom Kontrol Menüsü ===${RESET}"
  echo "  1) Gerekli bileşenleri indir / kur (install)"
  echo "  2) Projeyi başlat — Geliştirme modu (start)"
  echo "  3) Projeyi başlat — Production modu (start --prod)"
  echo "  4) Projeyi + Yerel Supabase DB başlat (start --with-db)"
  echo "  5) Projeyi durdur (stop)"
  echo "  6) Durum kontrolü (status)"
  echo "  7) Logları göster (logs)"
  echo "  8) Kalite & güvenlik taraması (check)"
  echo "  0) Çıkış"
  echo ""
  read -r -p "Seçiminiz [0-8]: " choice
  case "$choice" in
    1) cmd_install ;;
    2) cmd_start ;;
    3) cmd_start --prod ;;
    4) cmd_start --with-db ;;
    5) cmd_stop --with-db ;;
    6) cmd_status ;;
    7) cmd_logs ;;
    8) cmd_check ;;
    0) exit 0 ;;
    *) err "Geçersiz seçim."; exit 1 ;;
  esac
}

# ==============================================================================
# GİRİŞ NOKTASI
# ==============================================================================
main() {
  if [[ $# -eq 0 ]]; then
    if [[ -t 0 ]]; then
      interactive_menu
    else
      cmd_help
    fi
    exit 0
  fi

  local command="$1"
  shift

  case "$command" in
    install|setup) cmd_install "$@" ;;
    start)         cmd_start "$@" ;;
    stop)          cmd_stop "$@" ;;
    restart)       cmd_restart "$@" ;;
    status)        cmd_status "$@" ;;
    logs)          cmd_logs "$@" ;;
    check)         cmd_check "$@" ;;
    db-migrate)    cmd_db_migrate "$@" ;;
    help|-h|--help) cmd_help ;;
    *)
      err "Bilinmeyen komut: $command"
      echo ""
      cmd_help
      exit 1
      ;;
  esac
}

main "$@"
