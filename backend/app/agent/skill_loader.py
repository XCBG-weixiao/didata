from pathlib import Path
import re

import yaml

from app.agent.schemas import SkillDefinition, SkillMatch


class SkillLoader:
    def __init__(self, skills_dir: Path | None = None) -> None:
        base_dir = Path(__file__).resolve().parent
        self.skills_dir = skills_dir or (base_dir / "skills")
        self._skills: dict[str, SkillDefinition] = {}
        self.scan()

    def scan(self) -> None:
        self._skills.clear()
        for skill_file in sorted(self.skills_dir.glob("*/SKILL.md")):
            skill = self._parse_skill_file(skill_file)
            self._skills[skill.slug] = skill

    def list_skills(self) -> list[SkillDefinition]:
        return list(self._skills.values())

    def get(self, slug: str) -> SkillDefinition | None:
        return self._skills.get(slug)

    def match(self, user_prompt: str, dataset_columns: list[str] | None = None, limit: int = 4) -> list[SkillMatch]:
        searchable_text = " ".join([user_prompt, *(dataset_columns or [])]).lower()
        matches: list[SkillMatch] = []

        for skill in self._skills.values():
            score = 0.5
            hits: list[str] = []

            for keyword in [skill.slug, skill.name, *skill.tags, *skill.triggers]:
                normalized = str(keyword).lower()
                if normalized and normalized in searchable_text:
                    score += 1.5
                    hits.append(str(keyword))

            if dataset_columns and skill.slug in {"data-cleaning", "python-analysis", "chart-recommendation"}:
                score += 0.75
                hits.append("dataset")

            if "报告" in user_prompt or "洞察" in user_prompt:
                if skill.slug == "insight-reporting":
                    score += 1.0
                    hits.append("report")

            matches.append(
                SkillMatch(
                    skill=skill,
                    score=score,
                    reason="、".join(hits[:4]) if hits else "与当前分析意图相关",
                )
            )

        ranked = sorted(matches, key=lambda item: item.score, reverse=True)
        return [item for item in ranked[:limit] if item.score >= 1.0]

    def _parse_skill_file(self, path: Path) -> SkillDefinition:
        raw_text = path.read_text(encoding="utf-8")
        metadata: dict = {}
        body = raw_text

        if raw_text.startswith("---"):
            parts = raw_text.split("---", 2)
            if len(parts) >= 3:
                metadata = yaml.safe_load(parts[1]) or {}
                body = parts[2]

        summary = metadata.get("summary") or self._extract_summary(body)
        description = self._extract_description(body)
        slug = metadata.get("name") or path.parent.name
        tags = metadata.get("tags") or []
        triggers = metadata.get("triggers") or []
        version = str(metadata.get("version") or "1.0.0")

        return SkillDefinition(
            slug=slug,
            name=slug.replace("-", " ").title(),
            summary=summary,
            description=description,
            tags=tags,
            triggers=triggers,
            version=version,
            path=str(path),
        )

    @staticmethod
    def _extract_summary(body: str) -> str:
        for line in body.splitlines():
            clean = line.strip()
            if clean and not clean.startswith("#"):
                return clean[:180]
        return "用于增强数据分析流程的内置技能。"

    @staticmethod
    def _extract_description(body: str) -> str:
        paragraphs = [re.sub(r"\s+", " ", block).strip() for block in body.split("\n\n")]
        meaningful = [item for item in paragraphs if item and not item.startswith("#")]
        return meaningful[0] if meaningful else "内部技能说明。"
