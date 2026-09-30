/** Text value of a form field; FormData can also hold files, which are never expected here. */
export function formText(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}
