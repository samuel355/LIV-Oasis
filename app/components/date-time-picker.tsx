"use client";

import { useState } from "react";
import DatePicker from "@/app/components/date-picker";

type DateTimePickerProps = {
  name: string;
  defaultValue?: string;
  required?: boolean;
  ariaLabel?: string;
};

export default function DateTimePicker({
  name,
  defaultValue = "",
  required = false,
  ariaLabel = "Choose date and time",
}: DateTimePickerProps) {
  const [date, setDate] = useState(defaultValue.slice(0, 10));
  const [time, setTime] = useState(defaultValue.slice(11, 16));

  return (
    <div className="date-time-picker">
      <input
        type="hidden"
        name={name}
        value={date && time ? `${date}T${time}` : ""}
        required={required}
      />
      <DatePicker
        name={`${name}Date`}
        value={date}
        onChange={setDate}
        required={required}
        ariaLabel={ariaLabel}
      />
      <input
        name={`${name}Time`}
        type="time"
        value={time}
        required={required}
        aria-label={`${ariaLabel} time`}
        onChange={(event) => setTime(event.target.value)}
      />
    </div>
  );
}
