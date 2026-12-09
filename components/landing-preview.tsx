"use client";
import { useState } from "react";
import Link from "next/link";
import { Check, Circle, CalendarDays, ListChecks, Route } from "lucide-react";
import { Progress } from "./ui";

const sampleTasks = [
  "Outline the next project",
  "Review yesterday’s notes",
  "Practice a new skill",
];
const tabs = [
  { title: "Daily plan", icon: ListChecks },
  { title: "Calendar", icon: CalendarDays },
  { title: "Roadmap", icon: Route },
];
export default function LandingPreview() {
  const [tab, setTab] = useState("Daily plan");
  const [checked, setChecked] = useState([true, false, false]);
  const [day, setDay] = useState(9);
  const [milestones, setMilestones] = useState([true, false, false]);
  const toggle = (values: boolean[], index: number) =>
    values.map((value, i) => (i === index ? !value : value));
  return (
    <section
      className="landing-preview"
      aria-label="Interactive product preview"
    >
      <div className="panel">
        <div className="between wrap preview-nav">
          <div className="inline wrap">
            {tabs.map(({ title, icon: Icon }) => (
              <button
                key={title}
                className="button small"
                aria-pressed={tab === title}
                onClick={() => setTab(title)}
              >
                <Icon size={16} />
                {title}
              </button>
            ))}
          </div>
        </div>
        <div className="preview-content">
          {tab === "Daily plan" && (
            <>
              <div className="between">
                <h2>Today’s plan</h2>
                <span className="muted">
                  {checked.filter(Boolean).length} of 3 complete
                </span>
              </div>
              {sampleTasks.map((item, index) => (
                <button
                  key={item}
                  className="item-button"
                  aria-pressed={checked[index]}
                  onClick={() => setChecked(toggle(checked, index))}
                >
                  {checked[index] ? <Check size={16} /> : <Circle size={16} />}{" "}
                  {item}
                </button>
              ))}
            </>
          )}
          {tab === "Calendar" && (
            <>
              <h2>This week</h2>
              <div className="preview-days">
                {Array.from({ length: 7 }, (_, i) => 7 + i).map(
                  (date, index) => (
                    <button
                      className="button small"
                      key={date}
                      aria-pressed={date === day}
                      onClick={() => setDay(date)}
                    >
                      <small>
                        {
                          ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][
                            index
                          ]
                        }
                      </small>
                      <b>{date}</b>
                    </button>
                  ),
                )}
              </div>
              <p className="muted">
                {day === 9
                  ? "Project research · 35 min"
                  : day === 11
                    ? "Review project brief · 20 min"
                    : "No scheduled work on this sample day."}
              </p>
            </>
          )}
          {tab === "Roadmap" && (
            <>
              <h2>Ship a personal project</h2>
              <Progress
                label="Sample roadmap progress"
                value={Math.round(
                  (milestones.filter(Boolean).length / 3) * 100,
                )}
              />
              {[
                "Define the project scope",
                "Build a prototype",
                "Publish the project",
              ].map((label, index) => (
                <button
                  className="item-button"
                  key={label}
                  aria-pressed={milestones[index]}
                  onClick={() => setMilestones(toggle(milestones, index))}
                >
                  {milestones[index] ? (
                    <Check size={16} />
                  ) : (
                    <Circle size={16} />
                  )}{" "}
                  {label}
                </button>
              ))}
            </>
          )}
        </div>
        <Link href="/demo" className="button small preview-link">
          Open the full demo
        </Link>
      </div>
    </section>
  );
}
