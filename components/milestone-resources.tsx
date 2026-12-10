import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { roadmapResources } from "@/lib/roadmap-resources";

export default function MilestoneResources({
  roadmap,
  milestone,
}: {
  roadmap: string;
  milestone: string;
}) {
  return (
    <div className="milestone-resources" role="group" aria-label="Free learning resources">
      <strong>Free learning resources</strong>
      <ul>
        {roadmapResources(roadmap, milestone).map(({ label, href, videoId, channel }) => (
          <li key={href}>
            <a className={videoId ? "milestone-video" : undefined} href={href} target="_blank" rel="noreferrer">
              {videoId && (
                <Image
                  src={`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`}
                  alt=""
                  width={112}
                  height={63}
                  unoptimized
                  referrerPolicy="no-referrer"
                />
              )}
              <span>
                {label}
                {channel && <small>YouTube · {channel}</small>}
              </span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
