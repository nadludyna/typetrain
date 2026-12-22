import "./app.css";
import { mount } from "svelte";
import App from "./App.svelte";
import { HEIGHT, WIDTH } from "./typing/Keyboard.svelte";

// the frame of the page is laid out to the board's size (app.css, --board)
document.documentElement.style.setProperty("--board-w", `${WIDTH}`);
document.documentElement.style.setProperty("--board-h", `${HEIGHT}`);

const target = document.getElementById("app");
if (target) mount(App, { target });
