import { describe, expect, it } from "@jest/globals";
import {
  canCompleteTask,
  classifyGroupUpdate,
  isGroupChat,
  matchAssignee,
  parseGroupCommand,
} from "../bot/group-logic";

describe("group mode rules", () => {
  it("recognises group chats only", () => {
    expect(isGroupChat("group")).toBe(true);
    expect(isGroupChat("supergroup")).toBe(true);
    expect(isGroupChat("private")).toBe(false);
    expect(isGroupChat("channel")).toBe(false);
  });

  it("parses commands addressed to this bot", () => {
    expect(parseGroupCommand("/bayonnoma", "sadoouzBot")).toBe("bayonnoma");
    expect(parseGroupCommand("/bayonnoma@SadooUzBot", "sadoouzBot")).toBe(
      "bayonnoma",
    );
    expect(parseGroupCommand("/hujjat@sadoouzBot please", "sadoouzBot")).toBe(
      "hujjat",
    );
    expect(parseGroupCommand("/start@sadoouzBot", "sadoouzBot")).toBe("yordam");
    expect(parseGroupCommand("/tasks", "sadoouzBot")).toBe("topshiriqlar");
  });

  it("ignores other bots, unknown commands and plain text", () => {
    expect(parseGroupCommand("/bayonnoma@OtherBot", "sadoouzBot")).toBeNull();
    expect(parseGroupCommand("/history", "sadoouzBot")).toBeNull();
    expect(
      parseGroupCommand("bugungi majlis bayonnomasi", "sadoouzBot"),
    ).toBeNull();
    expect(parseGroupCommand("/bayonnomalar", "sadoouzBot")).toBeNull();
    expect(parseGroupCommand(undefined, "sadoouzBot")).toBeNull();
  });

  it("lets through only membership changes, migrations, its commands and buttons", () => {
    expect(classifyGroupUpdate({ my_chat_member: {} }, "b")).toBe("membership");
    expect(classifyGroupUpdate({ callback_query: {} }, "b")).toBe("callback");
    expect(
      classifyGroupUpdate({ message: { migrate_to_chat_id: -100123 } }, "b"),
    ).toBe("migration");
    expect(
      classifyGroupUpdate({ message: { text: "/bayonnoma@b" } }, "b"),
    ).toBe("command");
    expect(
      classifyGroupUpdate(
        {
          message: {
            text: "Assalomu alaykum, bugun majlis soat 10 da bo‘ladi, hamma kelsin.",
          },
        },
        "b",
      ),
    ).toBe("ignore");
    expect(classifyGroupUpdate({ message: {} }, "b")).toBe("ignore");
  });

  const members = [
    { id: "u1", fullName: "Aziz Karimov", telegramUsername: "aziz_k" },
    { id: "u2", fullName: "Dilshod Rahimov", telegramUsername: null },
    { id: "u3", fullName: "Aziz Tursunov", telegramUsername: "tursunov" },
  ];

  it("assigns by @username first", () => {
    expect(matchAssignee("@aziz_k", members)).toBe("u1");
    expect(matchAssignee("mas’ul: @Tursunov", members)).toBe("u3");
  });

  it("assigns by a unique surname, also with an Uzbek case ending", () => {
    expect(matchAssignee("Karimov A.", members)).toBe("u1");
    expect(matchAssignee("katta leytenant Rahimovga", members)).toBe("u2");
    expect(matchAssignee("RAHIMOV", members)).toBe("u2");
  });

  it("leaves ambiguous or unknown owners unassigned", () => {
    expect(matchAssignee("Aziz", members)).toBeNull(); // two members named Aziz
    expect(matchAssignee("Sobirov", members)).toBeNull();
    expect(matchAssignee("", members)).toBeNull();
    expect(matchAssignee(null, members)).toBeNull();
    expect(matchAssignee("Karimov", [])).toBeNull();
  });

  it("never assigns by a shared first name to a different person", () => {
    expect(
      matchAssignee("Aziz Tursunov", [
        { id: "u1", fullName: "Aziz Karimov", telegramUsername: null },
      ]),
    ).toBeNull();
    expect(matchAssignee("Tursunov Aziz", members)).toBe("u3");
  });

  it("lets the assignee, the creator or a group admin complete a task", () => {
    const task = { userId: "creator", assigneeId: "doer" };
    expect(canCompleteTask(task, "creator", false)).toBe(true);
    expect(canCompleteTask(task, "doer", false)).toBe(true);
    expect(canCompleteTask(task, "someone", true)).toBe(true);
    expect(canCompleteTask(task, "someone", false)).toBe(false);
  });
});
