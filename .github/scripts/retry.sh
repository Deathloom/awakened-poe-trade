# Deathloom fork (idea 43): retry a GitHub call that can fail on a passing server
# error (1.0.111's first publish did). Use: source .github/scripts/retry.sh; retry gh release ...
# Tries 3 times, 15 s then 30 s apart; exits with the last failure.
retry () {
  local n=1 max=3 code=0
  while true; do
    "$@" && return 0
    code=$?
    if (( n >= max )); then
      echo "::error::failed $max times: $*"
      return $code
    fi
    echo "::warning::try $n of $max failed (exit $code), trying again in $((n * 15)) s: $*"
    sleep $((n * 15))
    n=$((n + 1))
  done
}
