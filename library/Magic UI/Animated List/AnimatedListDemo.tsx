"use client";

import type { CSSProperties } from "react";
import { AnimatedList } from "./AnimatedList";
import "./animated-list-demo.css";

interface NotificationItem {
  name: string;
  description: string;
  icon: string;
  color: string;
  time: string;
}

const notifications: NotificationItem[] = [
  { name: "Payment received", description: "Magic UI", time: "15m ago", icon: "💸", color: "#00C9A7" },
  { name: "User signed up", description: "Magic UI", time: "10m ago", icon: "👤", color: "#FFB800" },
  { name: "New message", description: "Magic UI", time: "5m ago", icon: "💬", color: "#FF3D71" },
  { name: "New event", description: "Magic UI", time: "2m ago", icon: "🗞️", color: "#1E86FF" },
];

function Notification({ name, description, icon, color, time }: NotificationItem) {
  return (
    <article className="animated-notification">
      <span className="animated-notification__icon" style={{ backgroundColor: color } as CSSProperties}>
        {icon}
      </span>
      <span className="animated-notification__content">
        <span className="animated-notification__heading">
          <strong>{name}</strong>
          <time>{time}</time>
        </span>
        <span className="animated-notification__description">{description}</span>
      </span>
    </article>
  );
}

export function AnimatedListDemo({ className = "" }: { className?: string }) {
  return (
    <section className={["animated-list-demo", className].filter(Boolean).join(" ")}>
      <AnimatedList delay={100}>
        {notifications.map((item) => <Notification {...item} key={item.name} />)}
      </AnimatedList>
      <div className="animated-list-demo__fade" aria-hidden="true" />
    </section>
  );
}
