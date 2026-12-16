<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Event search uses in-browser sample data in src/lib/events.ts; column prefs saved per collector in localStorage — no backend connected yet.
- Keep event-volume visualization in a focused search component; the search page supplies result events and handles range navigation so chart presentation stays separate from search state.
