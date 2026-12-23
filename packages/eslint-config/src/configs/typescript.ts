import { isString } from "@zayne-labs/toolkit-type-helpers";
import { getDefaultPluginRenameMap } from "@/constants/defaults";
import { GLOB_ASTRO_TS, GLOB_MARKDOWN, GLOB_TS, GLOB_TSX } from "../globs";
import type { ExtractOptions, OptionsConfig, TypedFlatConfigItem } from "../types";
import { ensurePackages, interopDefault, renameRules, resolveTypeAwareOptions } from "../utils";

export const typescript = async (
	options: ExtractOptions<OptionsConfig["typescript"]> = {}
): Promise<TypedFlatConfigItem[]> => {
	const {
		componentExts = [],
		componentExtsTypeAware = [],
		erasableOnly = false,
		files: filesOption,
		isInEditor = true,
		overrides,
		parserOptions,
		stylistic = true,
	} = options;

	await ensurePackages([erasableOnly ? "eslint-plugin-erasable-syntax-only" : undefined]);

	const typeAware = resolveTypeAwareOptions(options);
	const isTypeAware = typeAware !== false;

	const {
		allowDefaultProject,
		files: filesTypeAwareOption,
		ignores: ignoresTypeAware = [`${GLOB_MARKDOWN}/**`, GLOB_ASTRO_TS],
		overrides: overridesTypeAware,
		rootDir: tsconfigRootDir = process.cwd(),
		tsconfigPath,
	} = typeAware || {};

	const files = filesOption ?? [GLOB_TS, GLOB_TSX, ...componentExts.map((ext) => `**/*.${ext}`)];

	const filesTypeAware = filesTypeAwareOption ?? [
		GLOB_TS,
		GLOB_TSX,
		...componentExtsTypeAware.map((ext) => `**/*.${ext}`),
	];

	const [tsEslint, eslintPluginErasableOnly] = await Promise.all([
		interopDefault(import("typescript-eslint")),
		erasableOnly ? interopDefault(import("eslint-plugin-erasable-syntax-only")) : undefined,
	]);

	const makeParser = (
		isInnerTypeAware: boolean,
		parsedFiles: string[],
		ignores?: string[]
	): TypedFlatConfigItem => {
		return {
			files: parsedFiles,

			...(ignores && { ignores }),

			languageOptions: {
				parser: tsEslint.parser,

				parserOptions: {
					extraFileExtensions: componentExts.map((ext) => `.${ext}`),

					sourceType: "module",

					...(isInnerTypeAware && {
						// == Explicit tsconfigs use `project`; otherwise the project service finds each file's nearest tsconfig
						// == @see https://typescript-eslint.io/packages/parser#projectservice
						...(tsconfigPath && !allowDefaultProject ?
							{ project: tsconfigPath }
						:	{
								projectService:
									allowDefaultProject ?
										{
											allowDefaultProject,
											...(isString(tsconfigPath) && { defaultProject: tsconfigPath }),
										}
									:	true,
							}),
						tsconfigRootDir,
					}),

					...parserOptions,
				},
			},

			name: `zayne/ts-eslint/${isInnerTypeAware ? "parser-type-aware" : "parser"}`,
		};
	};

	const recommendedRules = tsEslint.configs[isTypeAware ? "strictTypeChecked" : "strict"]
		.map((config) => config.rules)
		.reduce<TypedFlatConfigItem["rules"]>((accumulator, rules) => ({ ...accumulator, ...rules }), {});

	const recommendedStylisticRules = tsEslint.configs[isTypeAware ? "stylisticTypeChecked" : "stylistic"]
		.map((config) => config.rules)
		.reduce<TypedFlatConfigItem["rules"]>((accumulator, rules) => ({ ...accumulator, ...rules }), {});

	return [
		{
			name: "zayne/ts-eslint/setup",

			plugins: {
				"ts-eslint": tsEslint.plugin,
			},
		},

		// == Assign both type-aware and type-unaware parser for type-aware files and only type-unaware parser for the rest
		...(isTypeAware ?
			[makeParser(false, files), makeParser(true, filesTypeAware, ignoresTypeAware)]
		:	[makeParser(false, files)]),

		{
			files: isTypeAware ? filesTypeAware : files,

			ignores: isTypeAware ? ignoresTypeAware : [],

			name: `zayne/ts-eslint/recommended-${isTypeAware ? "strict-type-checked" : "strict"}`,

			rules: renameRules(recommendedRules, getDefaultPluginRenameMap()),
		},

		...((stylistic ?
			[
				{
					files: isTypeAware ? filesTypeAware : files,

					ignores: isTypeAware ? ignoresTypeAware : [],

					name: `zayne/ts-eslint/recommended-${isTypeAware ? "stylistic-type-checked" : "stylistic"}`,

					rules: renameRules(recommendedStylisticRules, getDefaultPluginRenameMap()),
				},
			]
		:	[]) satisfies TypedFlatConfigItem[]),

		{
			files,

			name: `zayne/ts-eslint/rules`,

			rules: {
				"ts-eslint/array-type": ["error", { default: "array-simple" }],
				"ts-eslint/consistent-type-definitions": ["error", "type"],
				"ts-eslint/default-param-last": "error",
				"ts-eslint/member-ordering": "error",
				"ts-eslint/method-signature-style": ["error", "property"],
				"ts-eslint/no-confusing-void-expression": "off",
				"ts-eslint/no-empty-function": [
					"error",
					{ allow: ["arrowFunctions", "functions", "methods"] },
				],
				"ts-eslint/no-import-type-side-effects": "error",
				"ts-eslint/no-shadow": "error",
				"ts-eslint/no-unused-expressions": [
					"error",
					{
						allowShortCircuit: true,
						allowTernary: true,
					},
				],
				"ts-eslint/no-unused-vars": [
					"warn",
					{
						args: "all",
						argsIgnorePattern: "^_",
						caughtErrors: "all",
						destructuredArrayIgnorePattern: "^_",
						enableAutofixRemoval: {
							imports: !isInEditor,
						},
						reportUsedIgnorePattern: true,
						vars: "all",
						varsIgnorePattern: "[iI]gnored",
					},
				],
				"ts-eslint/no-use-before-define": "off",
				"ts-eslint/no-useless-constructor": "error",
				"ts-eslint/no-useless-empty-export": "error",

				...overrides,
			},
		},

		...((isTypeAware ?
			[
				{
					files: filesTypeAware,

					ignores: ignoresTypeAware,

					name: "zayne/ts-eslint/rules-type-aware",

					rules: {
						"ts-eslint/no-unnecessary-type-conversion": "error",
						"ts-eslint/no-unnecessary-type-parameters": "off",
						"ts-eslint/non-nullable-type-assertion-style": "off",
						"ts-eslint/prefer-nullish-coalescing": ["error", { ignoreConditionalTests: true }],
						"ts-eslint/restrict-template-expressions": [
							"error",
							{
								allowAny: false,
								allowArray: false,
								allowBoolean: true,
								allowNever: true,
								allowNullish: true,
								allowNumber: true,
								allowRegExp: false,
							},
						],
						"ts-eslint/return-await": ["error", "in-try-catch"],

						...overridesTypeAware,
					},
				},
			]
		:	[]) satisfies TypedFlatConfigItem[]),

		...((erasableOnly ?
			[
				{
					name: "zayne/ts-eslint/erasable-syntax-only/recommended",

					plugins: {
						"erasable-syntax-only": eslintPluginErasableOnly,
					},

					rules: eslintPluginErasableOnly?.configs.recommended.rules as TypedFlatConfigItem["rules"],
				},
			]
		:	[]) satisfies TypedFlatConfigItem[]),
	];
};
