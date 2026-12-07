// Easy Sections: example of adding the prompt box to a reference field that already has its own field component.
// Not a file to copy as is. It shows the three lines to add to the project's existing component (marked "Easy
// Sections"); everything else stands for the project's own code and stays as it is.
import { Stack } from "@sanity/ui";
import { set, type ObjectFieldProps, type Reference } from "sanity";

import { GenerateSection } from "./GenerateSectionField"; // Easy Sections: the template copied next to this file

// Stands for what the project's field already renders, for example a preview of the picked section.
function ExistingPreview({ sectionRef }: { sectionRef?: string }) {
  return sectionRef ? null : null;
}

export default function SectionField(props: ObjectFieldProps<Reference>) {
  const ref = props.value?._ref;
  const { onChange, readOnly } = props.inputProps;
  return (
    <Stack gap={2}>
      {/* Easy Sections: the prompt box, only while no section is picked, above the default reference input. If the
          component already renders an older in-page generator here, this replaces it. */}
      {!ref && <GenerateSection readOnly={readOnly} onPick={(id) => onChange(set({ _type: "reference", _ref: id }))} />}
      {props.renderDefault(props)}
      <ExistingPreview sectionRef={ref} />
    </Stack>
  );
}
