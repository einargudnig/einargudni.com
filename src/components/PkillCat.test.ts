import { Story } from "@effect/ui/testing";
import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { PkillCat, PkillCatMessage, QuitEverything, Reopen } from "./PkillCat.ts";

const type = (text: string) => [...text].map((key) => PkillCatMessage.PressedKey({ key }));

describe("PkillCat", () => {
  for (const command of ["pkill cat", 'pkill -f "cat']) {
    it.effect(`${command} quits everything and Escape reopens it`, () =>
      Effect.gen(function* () {
        const s = yield* Story.make(PkillCat, {});
        for (const message of type(command)) s.send(message);
        assert.isTrue(s.model.quit);
        s.expectExact(QuitEverything).resolve(QuitEverything, undefined);

        s.send(PkillCatMessage.PressedKey({ key: "Escape" }));
        assert.isFalse(s.model.quit);
        s.expectExact(Reopen).resolve(Reopen, undefined);
      }),
    );
  }

  it.effect("other typing does nothing", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(PkillCat, {});
      for (const message of type("pkill dog cat")) s.send(message);
      assert.isFalse(s.model.quit);
    }),
  );
});
