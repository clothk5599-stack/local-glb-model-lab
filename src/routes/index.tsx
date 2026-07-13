import { ToolcraftApp } from "@/toolcraft/runtime/react";

import { appSchema } from "../app/app-schema";
import { ModelEditorCanvas, handleModelEditorPanelAction } from "../app/model-editor-renderer";

export function AppHome(): React.JSX.Element {
  return (
    <ToolcraftApp
      canvasContent={<ModelEditorCanvas />}
      className="h-dvh min-h-dvh"
      initialState={{
        panels: {
          timeline: {
            extended: true,
          },
        },
      }}
      onPanelAction={handleModelEditorPanelAction}
      renderDefaultCanvasMedia={false}
      schema={appSchema}
    />
  );
}
