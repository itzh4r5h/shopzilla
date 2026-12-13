import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { ThemeProvider } from "@mui/material/styles";
import "./css/index.css";
import { routes } from "./router/routes";
import { createAppTheme } from "./theme/mui-theme.js";

const router = createBrowserRouter(routes);
const theme = createAppTheme();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <RouterProvider router={router} />
    </ThemeProvider>
  </StrictMode>
);
