import { createRoot } from "react-dom/client";
import { ExampleScreen } from "./ExampleScreen.tsx";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root");
createRoot(root).render(<ExampleScreen />);
