import { Fragment } from "react";
import { cn } from "@/lib/utils";

const URL_REGEX = /(https?:\/\/[^\s<]+)/g;

interface LinkifiedTextProps {
  text: string;
  linkClassName?: string;
}

export function LinkifiedText({ text, linkClassName }: LinkifiedTextProps) {
  const parts = text.split(URL_REGEX);

  return (
    <span className="min-w-0 max-w-full whitespace-pre-wrap break-words">
      {parts.map((part, idx) => {
        if (!/^https?:\/\//.test(part)) {
          return <Fragment key={idx}>{part}</Fragment>;
        }

        const cleanUrl = part.replace(/[.,!?;:)]+$/, "");
        const trailing = part.slice(cleanUrl.length);

        return (
          <Fragment key={idx}>
            <a
              href={cleanUrl}
              target="_blank"
              rel="noreferrer"
              className={cn("underline underline-offset-2 font-medium", linkClassName)}
            >
              {cleanUrl}
            </a>
            {trailing}
          </Fragment>
        );
      })}
    </span>
  );
}
