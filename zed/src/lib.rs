//! Zed extension for Neyuki: runs the language server and the debug adapter
//! built into the `neyuki` executable (`neyuki lsp` and `neyuki dap`).

use zed_extension_api::{
    self as zed, serde_json, settings::LspSettings, DebugAdapterBinary, DebugConfig,
    DebugRequest, DebugScenario, DebugTaskDefinition, LanguageServerId, Result,
    StartDebuggingRequestArguments, StartDebuggingRequestArgumentsRequest, Worktree,
};

const SERVER_NAME: &str = "neyuki";
const ADAPTER_NAME: &str = "neyuki";

struct NeyukiExtension;

impl NeyukiExtension {
    /// `lsp.neyuki.binary.path` from the settings, or `neyuki` from the PATH.
    fn executable(worktree: &Worktree) -> Result<String> {
        let configured = LspSettings::for_worktree(SERVER_NAME, worktree)
            .ok()
            .and_then(|settings| settings.binary)
            .and_then(|binary| binary.path);
        if let Some(path) = configured {
            return Ok(path);
        }
        worktree.which("neyuki").ok_or_else(|| {
            "Could not find the `neyuki` executable. Install Neyuki and put it on the PATH, \
             or set `lsp.neyuki.binary.path` in your settings."
                .to_string()
        })
    }
}

impl zed::Extension for NeyukiExtension {
    fn new() -> Self {
        NeyukiExtension
    }

    fn language_server_command(
        &mut self,
        _language_server_id: &LanguageServerId,
        worktree: &Worktree,
    ) -> Result<zed::Command> {
        let binary = LspSettings::for_worktree(SERVER_NAME, worktree)
            .ok()
            .and_then(|settings| settings.binary);
        let args = binary
            .as_ref()
            .and_then(|binary| binary.arguments.clone())
            .unwrap_or_else(|| vec!["lsp".to_string()]);
        let mut env = worktree.shell_env();
        if let Some(extra) = binary.and_then(|binary| binary.env) {
            env.extend(extra);
        }
        Ok(zed::Command {
            command: Self::executable(worktree)?,
            args,
            env,
        })
    }

    fn language_server_initialization_options(
        &mut self,
        _language_server_id: &LanguageServerId,
        worktree: &Worktree,
    ) -> Result<Option<serde_json::Value>> {
        Ok(LspSettings::for_worktree(SERVER_NAME, worktree)
            .ok()
            .and_then(|settings| settings.initialization_options))
    }

    fn language_server_workspace_configuration(
        &mut self,
        _language_server_id: &LanguageServerId,
        worktree: &Worktree,
    ) -> Result<Option<serde_json::Value>> {
        Ok(LspSettings::for_worktree(SERVER_NAME, worktree)
            .ok()
            .and_then(|settings| settings.settings))
    }

    fn get_dap_binary(
        &mut self,
        adapter_name: String,
        config: DebugTaskDefinition,
        user_provided_debug_adapter_path: Option<String>,
        worktree: &Worktree,
    ) -> Result<DebugAdapterBinary, String> {
        if adapter_name != ADAPTER_NAME {
            return Err(format!("unknown debug adapter `{adapter_name}`"));
        }
        let mut configuration: serde_json::Value = serde_json::from_str(&config.config)
            .map_err(|err| format!("invalid debug configuration: {err}"))?;
        let request = self.dap_request_kind(adapter_name, configuration.clone())?;
        let cwd = configuration
            .get("cwd")
            .and_then(|cwd| cwd.as_str())
            .map(str::to_string)
            .unwrap_or_else(|| worktree.root_path());
        if let Some(object) = configuration.as_object_mut() {
            object.entry("cwd").or_insert_with(|| cwd.clone().into());
        }
        let command = match user_provided_debug_adapter_path {
            Some(path) => path,
            None => Self::executable(worktree)?,
        };
        Ok(DebugAdapterBinary {
            command: Some(command),
            arguments: vec!["dap".to_string()],
            envs: worktree.shell_env(),
            cwd: Some(cwd),
            connection: None,
            request_args: StartDebuggingRequestArguments {
                configuration: configuration.to_string(),
                request,
            },
        })
    }

    fn dap_request_kind(
        &mut self,
        _adapter_name: String,
        config: serde_json::Value,
    ) -> Result<StartDebuggingRequestArgumentsRequest, String> {
        match config.get("request").and_then(|request| request.as_str()) {
            Some("launch") | None => Ok(StartDebuggingRequestArgumentsRequest::Launch),
            Some(other) => Err(format!(
                "the Neyuki debugger only supports `launch`, not `{other}`"
            )),
        }
    }

    fn dap_config_to_scenario(&mut self, config: DebugConfig) -> Result<DebugScenario, String> {
        let DebugRequest::Launch(launch) = config.request else {
            return Err("the Neyuki debugger cannot attach to a running process".to_string());
        };
        let mut configuration = serde_json::json!({
            "request": "launch",
            "program": launch.program,
            "stopOnEntry": config.stop_on_entry.unwrap_or(false),
        });
        if let Some(cwd) = launch.cwd {
            configuration["cwd"] = cwd.into();
        }
        Ok(DebugScenario {
            label: config.label,
            adapter: config.adapter,
            build: None,
            config: configuration.to_string(),
            tcp_connection: None,
        })
    }
}

zed::register_extension!(NeyukiExtension);
