export async function postForm(form: HTMLFormElement): Promise<{ ok: false; error: string } | { ok: true; redirect: string }> {
  let response: Response;
  try {
    response = await fetch(form.action, { method: "post", body: new FormData(form) });
  } catch {
    return { ok: false, error: "Could not reach the server. Try again." };
  }
  const error = new URL(response.url).searchParams.get("error");
  if (error) return { ok: false, error };
  if (!response.ok) return { ok: false, error: "Something went wrong. Try again." };
  return { ok: true, redirect: response.url };
}
