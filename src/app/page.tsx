"use client";

import * as React from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Badge,
  Button,
  Avatar,
} from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { Flame, Target, Users, Mic, ArrowRight } from "lucide-react";

export default function HomePage() {
  const { t } = useI18n();

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-300">
      {/* Greeting Banner */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t("home.greeting")}, Fatih 👋
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("home.streakDays", { days: 5 })} 🔥 | B2 Upper-Intermediate
          </p>
        </div>
        <Badge variant="live">● LIVE SFU</Badge>
      </div>

      {/* Speaking Club Widget - Top 3 Active Rooms (§9.3) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mic className="h-4 w-4 text-primary-600 dark:text-primary-400" />
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              {t("home.speakingClubsTitle")}
            </h3>
          </div>
          <button className="text-xs font-semibold text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-1">
            <span>{t("home.seeAllClubs")}</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>

        <div className="space-y-2.5">
          {/* Room 1 */}
          <Card className="hover:border-primary-500/50 transition-colors cursor-pointer p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Avatar fallback="Ayşe" size="md" isOnline={true} />
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">
                      Travel & Culture
                    </span>
                    <Badge variant="live">LIVE</Badge>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ms. Ayşe (Teacher) · B1-C1
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                <Users className="h-3.5 w-3.5 text-accent" />
                <span>42</span>
              </div>
            </div>
          </Card>

          {/* Room 2 */}
          <Card className="hover:border-primary-500/50 transition-colors cursor-pointer p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Avatar fallback="Can" size="md" isOnline={true} />
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">
                      Job Interviews & Career
                    </span>
                    <Badge variant="live">LIVE</Badge>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Mr. Can (Teacher) · B2-C2
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                <Users className="h-3.5 w-3.5 text-accent" />
                <span>31</span>
              </div>
            </div>
          </Card>

          {/* Room 3 */}
          <Card className="hover:border-primary-500/50 transition-colors cursor-pointer p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Avatar fallback="Elif" size="md" isOnline={true} />
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-sm text-slate-900 dark:text-white">
                      Daily Routines & Slang
                    </span>
                    <Badge variant="live">LIVE</Badge>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ms. Elif (Teacher) · A2-B1
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                <Users className="h-3.5 w-3.5 text-accent" />
                <span>27</span>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* Upcoming Event & Daily Goal Mini Widget */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
            <Flame className="h-4 w-4" />
            <span>Streak</span>
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-white">5 Gün 🔥</div>
          <p className="text-[11px] text-slate-500">Hedef: 7 güne ulaş!</p>
        </Card>

        <Card className="p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-primary-600 dark:text-primary-400">
            <Target className="h-4 w-4" />
            <span>{t("home.dailyGoal")}</span>
          </div>
          <div className="text-xl font-bold text-slate-900 dark:text-white">60%</div>
          <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
            <div className="bg-primary-600 h-full w-[60%] rounded-full" />
          </div>
        </Card>
      </div>
    </div>
  );
}
