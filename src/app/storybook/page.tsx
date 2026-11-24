"use client";

import * as React from "react";
import {
  Button,
  Input,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Badge,
  Avatar,
  Modal,
} from "@/components/ui";

export default function StorybookShowcasePage() {
  const [modalOpen, setModalOpen] = React.useState(false);
  const [isDarkMode, setIsDarkMode] = React.useState(false);

  return (
    <div
      className={`min-h-screen p-6 pb-24 space-y-8 ${isDarkMode ? "dark bg-slate-950 text-white" : "bg-slate-50 text-slate-900"}`}
    >
      <div className="flex items-center justify-between border-b pb-4 border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold">LangRoom Component Storybook</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Design System UI Playground</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setIsDarkMode(!isDarkMode)}>
          {isDarkMode ? "☀️ Light Mode" : "🌙 Dark Mode"}
        </Button>
      </div>

      {/* Buttons Showcase */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">1. Buttons & Variants</h2>
        <div className="flex flex-wrap gap-3 items-center">
          <Button variant="primary">Primary Action</Button>
          <Button variant="accent">Live Accent</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="subtle">Subtle</Button>
          <Button variant="primary" isLoading>
            Loading
          </Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
        </div>
      </section>

      {/* Badges Showcase */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">2. Badges & Indicators</h2>
        <div className="flex flex-wrap gap-2 items-center">
          <Badge variant="live">LIVE SPEAKING</Badge>
          <Badge variant="success">Completed</Badge>
          <Badge variant="warning">Upcoming (15m)</Badge>
          <Badge variant="danger">Cancelled</Badge>
          <Badge variant="default">General</Badge>
          <Badge variant="outline">CEFR B2</Badge>
        </div>
      </section>

      {/* Inputs Showcase */}
      <section className="space-y-3 max-w-sm">
        <h2 className="text-lg font-semibold">3. Form Inputs</h2>
        <Input label="Email Address" placeholder="student@example.com" />
        <Input
          label="Invitation Code"
          placeholder="INV-2026-XXXX"
          helperText="Your teacher provides this code"
        />
        <Input
          label="Password"
          type="password"
          error="Minimum 10 characters required"
          defaultValue="short"
        />
      </section>

      {/* Avatars Showcase */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">4. Avatars</h2>
        <div className="flex items-center gap-4">
          <Avatar fallback="FY" size="sm" isOnline={true} />
          <Avatar fallback="Can" size="md" isOnline={true} />
          <Avatar fallback="Ayşe" size="lg" isOnline={false} />
        </div>
      </section>

      {/* Cards Showcase */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">5. Cards</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle>Travel & Culture</CardTitle>
                <Badge variant="live">LIVE</Badge>
              </div>
              <CardDescription>Speaking Club with Ms. Ayşe</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Discuss backpacking stories, airport vocabulary and asking for directions.
              </p>
            </CardContent>
            <CardFooter className="justify-between">
              <span className="text-xs text-slate-500">42 listeners</span>
              <Button size="sm" onClick={() => setModalOpen(true)}>
                Join Details
              </Button>
            </CardFooter>
          </Card>
        </div>
      </section>

      {/* Modal Dialog */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Join Speaking Room"
        description="Travel & Culture Room"
      >
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
          Microphone will be muted upon entry. You can request speaking privileges at any time.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setModalOpen(false)}>
            Cancel
          </Button>
          <Button variant="accent" size="sm" onClick={() => setModalOpen(false)}>
            Enter Room
          </Button>
        </div>
      </Modal>
    </div>
  );
}
