import { defineChannel, GET, POST } from "eve/channels";
import { z } from "zod";
import { getModelConfigSummary } from "../lib/models.js";
import {
  getSpeechConfigSummary,
  isSpeechEnabled,
  synthesizeSpeech,
} from "../lib/speech.js";
import { world } from "../lib/world/definition.js";

const speakRequestSchema = z.object({
  text: z.string().min(1).max(4000),
  speaker: z.string().min(1).max(64).optional(),
  voice: z.string().min(1).max(80).optional(),
});

export default defineChannel({
  cors: true,
  routes: [
    GET("/eve/v1/adventure/config", async () => {
      return Response.json({
        models: getModelConfigSummary(),
        speech: getSpeechConfigSummary(),
        world: {
          start: world.start,
          rooms: Object.values(world.rooms).map((room) => ({
            id: room.id,
            name: room.name,
            exits: room.exits,
          })),
          npcs: Object.values(world.npcs).map((npc) => ({
            id: npc.id,
            name: npc.name,
            location: npc.location,
            voice: npc.voice,
          })),
        },
      });
    }),

    POST("/eve/v1/adventure/speak", async (request) => {
      if (!isSpeechEnabled()) {
        return Response.json(
          { ok: false, error: "Speech is disabled (SPEECH_ENABLED=false)." },
          { status: 503 },
        );
      }

      let rawBody: unknown;
      try {
        rawBody = await request.json();
      } catch {
        return Response.json(
          { ok: false, error: "Request body must be valid JSON." },
          { status: 400 },
        );
      }

      const parsed = speakRequestSchema.safeParse(rawBody);
      if (!parsed.success) {
        return Response.json(
          {
            ok: false,
            error: "Invalid speech request.",
            issues: parsed.error.issues,
          },
          { status: 400 },
        );
      }

      try {
        const result = await synthesizeSpeech({
          text: parsed.data.text,
          speaker: parsed.data.speaker,
          voice: parsed.data.voice,
          signal: request.signal,
        });

        return new Response(new Uint8Array(result.audio), {
          status: 200,
          headers: {
            "content-type": result.contentType,
            "cache-control": "no-store",
            "x-adventure-speaker": result.speaker,
            "x-adventure-voice": result.voice,
            "x-adventure-speech-model": result.model,
          },
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Speech synthesis failed.";
        return Response.json({ ok: false, error: message }, { status: 503 });
      }
    }),
  ],
});
