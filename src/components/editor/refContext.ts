import type { Editor } from "@tiptap/core";
import { createContext } from "react";

/** Présent autour d'un texte d'histoire : active les liens vers le répertoire. register signale l'éditeur au panneau. */
export const RefContext = createContext<{ register?: (editor: Editor) => () => void } | null>(null);
