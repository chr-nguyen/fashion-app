export const prerender = false;

const GOOGLE_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_MODEL = "gemini-3-pro-image-preview";
const MAX_GARMENTS = 4;

export async function POST({ request }) {
  const apiKey = import.meta.env.GOOGLE_API_KEY;
  const model = import.meta.env.GOOGLE_IMAGE_MODEL || DEFAULT_MODEL;

  if (!apiKey) {
    return json(
      {
        error:
          "Missing GOOGLE_API_KEY. Add it to your environment before generating try-on renders.",
      },
      500
    );
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "Invalid JSON body." }, 400);
  }

  const baseModelImage = payload?.baseModelImage;
  const garments = Array.isArray(payload?.garments) ? payload.garments : [];
  const styleNotes =
    typeof payload?.styleNotes === "string" ? payload.styleNotes.trim() : "";

  if (!baseModelImage?.dataUrl) {
    return json(
      { error: "Upload a reference model photo before generating a try-on." },
      400
    );
  }

  const visibleGarments = garments
    .filter((garment) => garment?.dataUrl && garment?.name)
    .slice(0, MAX_GARMENTS);

  if (!visibleGarments.length) {
    return json(
      { error: "Add at least one visible garment before generating a try-on." },
      400
    );
  }

  try {
    const contents = [
      {
        role: "user",
        parts: buildPromptParts(baseModelImage, visibleGarments, styleNotes),
      },
    ];

    const response = await fetch(
      `${GOOGLE_API_URL}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents,
          generationConfig: {
            imageConfig: {
              aspectRatio: "3:4",
              imageSize: "2K",
            },
            responseModalities: ["TEXT", "IMAGE"],
          },
        }),
      }
    );

    let data = null;
    try {
      data = await response.json();
    } catch {
      return json(
        {
          error: "Google returned a non-JSON response.",
        },
        502
      );
    }

    if (!response.ok) {
      return json(
        {
          error:
            data?.error?.message ||
            "Google image generation failed. Check the model name, key, and billing setup.",
        },
        response.status
      );
    }

    const images = extractImages(data);
    const text = extractText(data);

    if (!images.length) {
      return json(
        {
          error:
            text ||
            "The model returned text but no image. Try again with fewer garments or clearer references.",
        },
        502
      );
    }

    return json({
      images,
      promptSummary: buildPromptSummary(visibleGarments, styleNotes),
      text,
      truncatedGarments: Math.max(0, garments.length - visibleGarments.length),
      model,
    });
  } catch (error) {
    return json(
      {
        error:
          error instanceof Error
            ? error.message
            : "The try-on request failed before Google returned a result.",
      },
      500
    );
  }
}

function buildPromptParts(baseModelImage, garments, styleNotes) {
  const parts = [];

  parts.push({
    text: [
      "Create a photorealistic virtual try-on fashion image.",
      "Preserve the identity, face, body shape, pose, camera framing, and lighting of the first image exactly.",
      "Apply the garments from the following reference images onto that same person as one cohesive outfit.",
      "Treat transparent areas in garment references as background and preserve only the visible clothing item.",
      "Keep garment colors, logos, textures, patterns, trims, and silhouette faithful to the references.",
      "Do not add new garments or accessories unless they are explicitly shown.",
      "Output one polished 3:4 editorial ecommerce-style image with the subject centered and fully visible.",
      styleNotes
        ? `Creative direction: ${styleNotes}`
        : "Creative direction: neutral studio styling, realistic fashion photography, clean finish.",
    ].join(" "),
  });

  parts.push({
    text: "Image 1 is the person/model reference to preserve.",
  });
  parts.push(toInlineData(baseModelImage.dataUrl));

  garments.forEach((garment, index) => {
    parts.push({
      text: `Image ${index + 2} is garment reference ${index + 1}: ${garment.name}. Category: ${garment.categoryLabel}. Source type: ${garment.sourceLabel}.`,
    });
    parts.push(toInlineData(garment.dataUrl));
  });

  return parts;
}

function buildPromptSummary(garments, styleNotes) {
  const garmentList = garments
    .map((garment) => `${garment.name} (${garment.categoryLabel})`)
    .join(", ");

  return styleNotes
    ? `${garmentList}. Notes: ${styleNotes}`
    : garmentList;
}

function toInlineData(dataUrl) {
  const match = /^data:(.+?);base64,(.+)$/.exec(dataUrl);
  if (!match) {
    throw new Error("Unsupported image payload.");
  }

  return {
    inlineData: {
      mimeType: match[1],
      data: match[2],
    },
  };
}

function extractImages(data) {
  const images = [];
  const candidates = Array.isArray(data?.candidates) ? data.candidates : [];

  for (const candidate of candidates) {
    const parts = candidate?.content?.parts ?? [];
    for (const part of parts) {
      const inlineData = part?.inlineData || part?.inline_data;
      if (inlineData?.data && inlineData?.mimeType) {
        images.push({
          mimeType: inlineData.mimeType,
          dataUrl: `data:${inlineData.mimeType};base64,${inlineData.data}`,
        });
      }
    }
  }

  return images;
}

function extractText(data) {
  const candidates = Array.isArray(data?.candidates) ? data.candidates : [];
  const textParts = [];

  for (const candidate of candidates) {
    const parts = candidate?.content?.parts ?? [];
    for (const part of parts) {
      if (typeof part?.text === "string" && part.text.trim()) {
        textParts.push(part.text.trim());
      }
    }
  }

  return textParts.join("\n\n");
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}
