import { pickKeys } from "@zayne-labs/toolkit-core";
import { assert, type Awaitable } from "@zayne-labs/toolkit-type-helpers";
import type { Linter } from "eslint";
import { FlatConfigComposer } from "eslint-flat-config-utils";
import { findUpSync } from "find-up-simple";
import { isPackageExists } from "local-pkg";
import {
	astro,
	baseline,
	command,
	comments,
	depend,
	expo,
	gitIgnores,
	ignores,
	imports,
	javascript,
	jsdoc,
	jsonc,
	jsx,
	markdown,
	node,
	perfectionist,
	pnpm,
	react,
	regexp,
	solid,
	sortPackageJson,
	sortTsconfig,
	stylistic,
	tailwindcssBetter,
	tanstack,
	toml,
	typescript,
	unicorn,
	vue,
	yaml,
} from "./configs";
import { getDefaultPluginRenameMap } from "./constants/defaults";
import { GLOB_JSON, GLOB_JSON5, GLOB_JSONC, GLOB_MARKDOWN, GLOB_TOML, GLOB_YAML } from "./globs";
import type { ConfigNames, OptionsConfig, TypedFlatConfigItem } from "./types";
import { isInEditorEnv, resolveOptions, resolveTypeAwareOptions } from "./utils";

const flatConfigKeys = [
	"name",
	"languageOptions",
	"linterOptions",
	"processor",
	"plugins",
	"rules",
	"settings",
] satisfies Array<keyof TypedFlatConfigItem>;

const ReactPackages = ["react", "react-dom"];

/**
 * @description Construct an array of ESLint flat config items.
 *
 * @param {OptionsConfig & TypedFlatConfigItem} options
 *  The options for generating the ESLint configurations.
 * @param {Awaitable<TypedFlatConfigItem | TypedFlatConfigItem[]>[]} userConfigs
 *  The user configurations to be merged with the generated configurations.
 * @returns {Promise<TypedFlatConfigItem[]>}
 *  The merged ESLint configurations.
 */
export const zayne = (
	// eslint-disable-next-line perfectionist/sort-intersection-types -- Ignore
	options: OptionsConfig & Omit<TypedFlatConfigItem, "files" | "ignores"> = {},
	...userConfigs: Array<
		Awaitable<FlatConfigComposer | Linter.Config[] | TypedFlatConfigItem | TypedFlatConfigItem[]>
	>
	// eslint-disable-next-line complexity -- Ignore
): FlatConfigComposer<TypedFlatConfigItem, ConfigNames> => {
	const {
		autoRenamePlugins = true,
		componentExts = [],
		componentExtsTypeAware = [],
		ignores: userIgnores,
		type = "app",
		withDefaults = true,
		...restOfOptions
	} = options;

	// == These configs are too needful to be turned off with a single switch, plus won't harm things much
	const enableGitignore = restOfOptions.gitignore ?? true;
	const enableJsx = restOfOptions.jsx ?? true;

	// == These ones won't matter if they are all turned off at once
	const enableBaseline =
		restOfOptions.baseline
		?? (withDefaults && (type === "lib" || type === "lib-strict" || type === "app-strict"));
	const enableComments = restOfOptions.comments ?? withDefaults;
	const enableImports = restOfOptions.imports ?? withDefaults;
	const enableJsdoc = restOfOptions.jsdoc ?? withDefaults;
	const enableJsonc = restOfOptions.jsonc ?? withDefaults;
	const enableNode = restOfOptions.node ?? withDefaults;
	const enablePerfectionist = restOfOptions.perfectionist ?? withDefaults;
	const enableReact =
		restOfOptions.react ?? (withDefaults && ReactPackages.some((pkg) => isPackageExists(pkg)));
	const enableRegexp = restOfOptions.regexp ?? withDefaults;
	const enableStylistic = restOfOptions.stylistic ?? withDefaults;
	const enableToml = restOfOptions.toml ?? withDefaults;
	const enableTypeScript =
		restOfOptions.typescript
		?? ((withDefaults && isPackageExists("typescript"))
			|| isPackageExists("@typescript/native-preview"));
	const enableUnicorn = restOfOptions.unicorn ?? withDefaults;
	const enableYaml = restOfOptions.yaml ?? withDefaults;
	const enableMarkdown = restOfOptions.markdown ?? withDefaults;
	const enablePnpmCatalogs =
		restOfOptions.pnpm ?? (withDefaults && Boolean(findUpSync("pnpm-workspace.yaml")));

	const isInEditor = restOfOptions.isInEditor ?? isInEditorEnv();

	if (isInEditor) {
		console.info("[@zayne-labs/eslint-config] Detected running in editor, some rules are disabled.");
	}

	const isStylistic = Boolean(enableStylistic);
	const typeScriptOptions = resolveOptions(enableTypeScript);

	// == Single source of truth for type awareness (also maps the deprecated top-level options)
	const typeAware = enableTypeScript ? resolveTypeAwareOptions(typeScriptOptions) : false;
	const isTypeAware = typeAware !== false;
	const filesTypeAware = typeAware ? typeAware.files : undefined;
	const ignoresTypeAware = typeAware ? typeAware.ignores : undefined;

	const configs: Array<Awaitable<TypedFlatConfigItem[]>> = [
		// == Base configs
		ignores(userIgnores, !isTypeAware),
		javascript({
			isInEditor,
			...restOfOptions.javascript,
		}),
		command(),
	];

	if (enableGitignore) {
		configs.push(gitIgnores(resolveOptions(enableGitignore)));
	}

	// == Other configs
	if (enableJsx) {
		configs.push(jsx(resolveOptions(enableJsx)));
	}

	if (restOfOptions.vue) {
		componentExts.push("vue");

		(resolveOptions(restOfOptions.vue).typescript ?? isTypeAware)
			&& void componentExtsTypeAware.push("vue");
	}

	if (restOfOptions.astro) {
		componentExts.push("astro");

		(resolveOptions(restOfOptions.astro).typescript ?? isTypeAware)
			&& void componentExtsTypeAware.push("astro");
	}

	if (enableTypeScript) {
		configs.push(
			typescript({
				componentExts,
				componentExtsTypeAware,
				stylistic: isStylistic,
				...typeScriptOptions,
				typeAware,
			})
		);
	}

	if (enableStylistic) {
		configs.push(
			stylistic({
				jsx: Boolean(enableJsx),
				...resolveOptions(enableStylistic),
			})
		);
	}

	if (enableComments) {
		configs.push(
			comments({
				type,
				...resolveOptions(enableComments),
			})
		);
	}

	if (enableImports) {
		configs.push(
			imports({
				stylistic: isStylistic,
				typescript: isTypeAware,
				...resolveOptions(enableImports),
			})
		);
	}

	if (enablePnpmCatalogs) {
		configs.push(
			pnpm({
				isInEditor,
				json: enableJsonc !== false,
				yaml: enableYaml !== false,
				...resolveOptions(enablePnpmCatalogs),
			})
		);
	}

	if (enableNode) {
		configs.push(
			node({
				type,
				...resolveOptions(enableNode),
			})
		);
	}

	if (enablePerfectionist) {
		configs.push(perfectionist(resolveOptions(enablePerfectionist)));
	}

	if (enableBaseline) {
		configs.push(
			baseline({
				filesTypeAware,
				ignoresTypeAware,
				typescript: isTypeAware,
				...resolveOptions(enableBaseline),
			})
		);
	}

	if (enableUnicorn) {
		configs.push(
			unicorn({
				languages: {
					markdown: Boolean(enableMarkdown),
					toml: Boolean(enableToml),
					yaml: Boolean(enableYaml),
				},
				type,
				...resolveOptions(enableUnicorn),
			})
		);
	}

	if (enableJsonc) {
		configs.push(jsonc(resolveOptions(enableJsonc)), sortPackageJson(), sortTsconfig());
	}

	if (enableJsdoc) {
		configs.push(
			jsdoc({
				stylistic: isStylistic,
				...resolveOptions(enableJsdoc),
			})
		);
	}

	if (enableToml) {
		configs.push(
			toml({
				stylistic: isStylistic,
				...resolveOptions(enableToml),
			})
		);
	}

	if (enableYaml) {
		configs.push(
			yaml({
				stylistic: isStylistic,
				...resolveOptions(enableYaml),
			})
		);
	}

	if (enableMarkdown) {
		configs.push(
			markdown({
				componentExts,
				...resolveOptions(enableMarkdown),
			})
		);
	}

	if (enableReact) {
		configs.push(
			react({
				filesTypeAware,
				ignoresTypeAware,
				typescript: isTypeAware,
				...resolveOptions(enableReact),
			})
		);
	}

	if (enableRegexp) {
		configs.push(regexp(resolveOptions(enableRegexp)));
	}

	if (restOfOptions.vue) {
		configs.push(
			vue({
				stylistic: isStylistic,
				typescript: isTypeAware,
				...resolveOptions(restOfOptions.vue),
			})
		);
	}

	if (restOfOptions.solid) {
		configs.push(
			solid({
				filesTypeAware,
				typescript: isTypeAware,
				...resolveOptions(restOfOptions.solid),
			})
		);
	}

	if (restOfOptions.astro) {
		configs.push(
			astro({
				typescript: isTypeAware,
				...resolveOptions(restOfOptions.astro),
			})
		);
	}

	if (restOfOptions.expo) {
		configs.push(expo(resolveOptions(restOfOptions.expo)));
	}

	if (restOfOptions.tailwindcssBetter) {
		configs.push(tailwindcssBetter(resolveOptions(restOfOptions.tailwindcssBetter)));
	}

	if (restOfOptions.tanstack) {
		configs.push(tanstack(resolveOptions(restOfOptions.tanstack)));
	}

	if (restOfOptions.depend) {
		configs.push(depend(resolveOptions(restOfOptions.depend)));
	}

	assert(
		!("files" in restOfOptions),
		`[@zayne-labs/eslint-config]: The first argument should not contain the "files" property as the options are supposed to be global. Place it in the second config array instead.`
	);

	// User can optionally pass a flat config item to the first argument
	// We pick the known keys as ESLint would do schema validation
	const fusedConfig = pickKeys(options, flatConfigKeys as never);

	if (Object.keys(fusedConfig).length > 0) {
		configs.push([fusedConfig]);
	}

	let composer = new FlatConfigComposer<TypedFlatConfigItem, ConfigNames>().append(
		...configs,
		...(userConfigs as TypedFlatConfigItem[])
	);

	/**
	 * Markdown, JSON, YAML and TOML files are linted with their own ESLint language, whose `SourceCode`
	 * lacks JS-only APIs (e.g. `getScope`). Keep every config that has rules but no `files` constraint
	 * (core JS rules, plugin presets, user overrides) off those files, so JS rules can't leak into them.
	 * @see https://github.com/antfu/eslint-config/issues/837
	 */
	composer = composer.setDefaultIgnores((prev) => [
		...prev,
		...(enableMarkdown ? [GLOB_MARKDOWN] : []),
		...(enableJsonc ? [GLOB_JSON, GLOB_JSON5, GLOB_JSONC] : []),
		...(enableYaml ? [GLOB_YAML] : []),
		...(enableToml ? [GLOB_TOML] : []),
	]);

	if (autoRenamePlugins) {
		composer = composer.renamePlugins(getDefaultPluginRenameMap());
	}

	if (isInEditor) {
		composer = composer.disableRulesFix(["prefer-const"], {
			// eslint-disable-next-line ts-eslint/no-deprecated -- Ignore
			builtinRules: () => import("eslint/use-at-your-own-risk").then((r) => r.builtinRules as never),
		});
	}

	return composer;
};
