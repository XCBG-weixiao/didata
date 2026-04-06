from pathlib import Path
import re

import yaml

from app.agent.schemas import SkillDefinition, SkillMatch

DISABLED_SKILL_SLUGS = {"chart-recommendation"}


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
            if skill.slug in DISABLED_SKILL_SLUGS:
                continue
            self._skills[skill.slug] = skill

    def list_skills(self) -> list[SkillDefinition]:
        return list(self._skills.values())

    def get(self, slug: str) -> SkillDefinition | None:
        return self._skills.get(slug)

    def match(self, user_prompt: str, dataset_columns: list[str] | None = None, limit: int = 4) -> list[SkillMatch]:
        dataset_columns = dataset_columns or []
        searchable_text = " ".join([user_prompt, *dataset_columns]).lower()
        matches: list[SkillMatch] = []

        for skill in self._skills.values():
            score = 0.5
            hits: list[str] = []

            for keyword in [skill.slug, skill.name, *skill.tags, *skill.triggers]:
                normalized = str(keyword).lower()
                if normalized and normalized in searchable_text:
                    score += 1.5
                    hits.append(str(keyword))

            score += self._apply_skill_specific_boosts(skill.slug, searchable_text, dataset_columns, hits)

            if dataset_columns and skill.slug in {
                "data-cleaning",
                "python-analysis",
                "chart-visualization",
                "minimax-xlsx",
            }:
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

    def _apply_skill_specific_boosts(
        self,
        slug: str,
        searchable_text: str,
        dataset_columns: list[str],
        hits: list[str],
    ) -> float:
        score = 0.0

        def add_if_any(phrases: list[str], boost: float, label: str) -> None:
            nonlocal score
            if any(phrase in searchable_text for phrase in phrases):
                score += boost
                hits.append(label)

        spreadsheet_signals = [
            "excel",
            "xlsx",
            "xlsm",
            ".xlsx",
            ".xlsm",
            "spreadsheet",
            "worksheet",
            "workbook",
            "pivot table",
            "formula",
            "工作簿",
            "工作表",
            "电子表格",
            "透视表",
            "公式",
        ]
        chart_signals = [
            "chart",
            "visualization",
            "dashboard",
            "plot",
            "graph",
            "折线图",
            "柱状图",
            "饼图",
            "散点图",
            "趋势图",
            "图表",
            "可视化",
            "仪表盘",
            "看板",
        ]
        dataset_names = " ".join(dataset_columns).lower()

        if slug == "minimax-xlsx":
            add_if_any(spreadsheet_signals, 2.6, "spreadsheet")
            if any(suffix in dataset_names for suffix in [".xlsx", ".xlsm", ".xls", ".csv", ".tsv"]):
                score += 1.6
                hits.append("file")

        if slug == "chart-visualization":
            add_if_any(chart_signals, 2.8, "chart")
            if "chart_hint" in searchable_text or "echarts" in searchable_text:
                score += 1.0
                hits.append("chart-spec")

        return score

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
