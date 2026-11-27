## Share the project color with your team

Your colors stay on your machine. To give everyone on the team the same color, add a `.colorvibe.json` file to the root of the repository:

```json
{
  "preset": "react",
  "style": "aurora",
  "label": "Storefront"
}
```

Use `"color": "#0E5E6F"` instead of `preset` for a custom brand color. ColorVibe picks the file up automatically, and each person can still override it with their own choice.

## Rules for your own folders

Freelancer or agency? Color projects by folder with `colorvibe.rules` in your user settings:

```json
"colorvibe.rules": [
  { "folder": "**/client-acme*", "color": "#FF6600", "label": "ACME" },
  { "folder": "D:/work/**", "preset": "typescript", "style": "midnight" }
]
```
