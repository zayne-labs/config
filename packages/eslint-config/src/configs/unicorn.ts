import { GLOB_MARKDOWN, GLOB_SRC, GLOB_TOML, GLOB_YAML } from "../globs";
import type { ExtractOptions, OptionsConfig, TypedFlatConfigItem } from "../types";
import { interopDefault } from "../utils";

export const unicorn = async (
	options: ExtractOptions<OptionsConfig["unicorn"]> & {
		/**
		 * Non-JS languages that get unicorn's matching language presets.
		 * Each one requires its own config (`markdown`, `yaml`, `toml`) to be enabled, since that is what sets the file's language.
		 * @default { markdown: true, toml: true, yaml: true }
		 */
		languages?: { markdown?: boolean; toml?: boolean; yaml?: boolean };
	} = {}
): Promise<TypedFlatConfigItem[]> => {
	const { languages = {}, overrides, type = "app" } = options;

	const { markdown = true, toml = true, yaml = true } = languages;

	const eslintPluginUnicorn = await interopDefault(import("eslint-plugin-unicorn"));

	// == Disabling a rule is allowed for every language, so these also apply to the language presets below
	const disabledRules = {
		"unicorn/consistent-boolean-name": "off",
		"unicorn/consistent-class-member-order": "off",
		"unicorn/consistent-compound-words": "off",
		"unicorn/default-export-style": "off",
		"unicorn/filename-case": ["off", { cases: { camelCase: true, kebabCase: true, pascalCase: true } }],
		"unicorn/max-nested-calls": "off",
		"unicorn/name-replacements": "off",
		"unicorn/new-for-builtins": "off",
		"unicorn/no-array-for-each": "off",
		"unicorn/no-array-reduce": "off",
		"unicorn/no-asterisk-prefix-in-documentation-comments": "off",
		"unicorn/no-global-object-property-assignment": "off",
		"unicorn/no-immediate-mutation": "off",
		"unicorn/no-negated-condition": "off",
		"unicorn/no-non-function-verb-prefix": "off",
		"unicorn/no-null": "off",
		"unicorn/no-return-array-push": "off",
		"unicorn/no-top-level-assignment-in-function": "off",
		"unicorn/no-top-level-side-effects": "off",
		"unicorn/no-unnecessary-global-this": "off",
		"unicorn/no-unreadable-object-destructuring": "off",
		"unicorn/numeric-separators-style": "off",
		"unicorn/prefer-array-from-range": "off",
		"unicorn/prefer-await": "off",
		"unicorn/prefer-continue": "off", // Might reconsider
		"unicorn/prefer-early-return": "off", // Might reconsider
		"unicorn/prefer-else-if": "off",
		"unicorn/prefer-includes-over-repeated-comparisons": "off",
		"unicorn/prefer-native-coercion-functions": "off",
		"unicorn/prefer-simple-condition-first": "off",
		"unicorn/prefer-ternary": "off",
		"unicorn/require-array-sort-compare": "off",
		"unicorn/single-line-block-comment-style": "off",
	} satisfies TypedFlatConfigItem["rules"];

	const configs: TypedFlatConfigItem[] = [
		{
			...eslintPluginUnicorn.configs.recommended,

			files: [GLOB_SRC],
			name: "zayne/unicorn/recommended",
		},

		{
			files: [GLOB_SRC],
			name: "zayne/unicorn/rules",

			rules: {
				...disabledRules,
				"unicorn/no-useless-undefined": ["error", { checkArguments: true }],
				"unicorn/prefer-global-this": type === "lib" || type === "lib-strict" ? "warn" : "off",

				...overrides,
			},
		},
	];

	if (markdown) {
		configs.push({
			...eslintPluginUnicorn.configs["recommended-markdown"],

			files: [GLOB_MARKDOWN],
			name: "zayne/unicorn/markdown",

			rules: {
				...eslintPluginUnicorn.configs["recommended-markdown"].rules,
				...disabledRules,
			},
		});
	}

	if (yaml) {
		configs.push({
			...eslintPluginUnicorn.configs["recommended-yaml"],

			files: [GLOB_YAML],
			name: "zayne/unicorn/yaml",

			rules: {
				...eslintPluginUnicorn.configs["recommended-yaml"].rules,
				...disabledRules,
			},
		});
	}

	if (toml) {
		configs.push({
			...eslintPluginUnicorn.configs["recommended-toml"],

			files: [GLOB_TOML],
			name: "zayne/unicorn/toml",

			rules: {
				...eslintPluginUnicorn.configs["recommended-toml"].rules,
				...disabledRules,
			},
		});
	}

	return configs;
};
