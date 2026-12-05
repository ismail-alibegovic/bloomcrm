import { describe, expect, it } from "vitest";
import { getInitials } from "@/lib/utils";

describe("getInitials", () => {
  it("ignores academic and medical title prefixes when generating avatar initials", () => {
    expect(getInitials("dr. stom. Haris Efović")).toBe("HE");
    expect(getInitials("Dr. Tarik Kovačević")).toBe("TK");
    expect(getInitials("Selma Mujić")).toBe("SM");
  });
});
